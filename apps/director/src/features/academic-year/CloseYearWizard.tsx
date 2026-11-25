import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Field, Select, StateView, Table, Textarea, useConfirm, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import { fmtXOF } from '@/utils/format';
import type { ClassClosureSummary, ClassGroup, NiveauReussite, PromotionOverride, PromotionReport, UnplacedStudent, YearResult } from '@/types/domain';

type Step = 1 | 2 | 3 | 4;

const STEP_LABELS: Record<Step, string> = {
  1: '1. Clôture des résultats',
  2: '2. Diplômés & Renvoyés',
  3: '3. Bascule N+1',
  4: '4. Bilan de clôture',
};

const REASON_LABEL: Record<UnplacedStudent['reason'], string> = {
  ORIENTATION_NEEDED: 'À orienter (palier)',
  NO_TARGET_CLASS: 'Classe cible manquante',
  LAST_LEVEL: 'Fin de cycle',
};

const MENTION_LABEL: Record<string, string> = {
  excellent: 'Excellent',
  tres_bien: 'Très bien',
  bien: 'Bien',
  assez_bien: 'Assez bien',
  passable: 'Passable',
  insuffisant: 'Insuffisant',
};

const pct = (n: number) => `${Math.round(n * 10) / 10} %`;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ minWidth: 150, padding: '10px 14px', border: '1px solid var(--color-border)', borderRadius: 10 }}>
      <div className="text-xs text-muted">{label}</div>
      <div style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>{value}</div>
    </div>
  );
}

/**
 * Assistant de clôture de l'année scolaire.
 *
 * 4 étapes séquentielles : clôture des résultats → diplômés/renvoyés →
 * bascule N+1 → bilan de clôture.
 */
export default function CloseYearWizard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { school, academicResults, classes, students, bilanAnnuel, paymentConfig } = useServices();

  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // ── Données communes ──────────────────────────────────────────────
  const yearsQuery = useQuery({ queryKey: ['academic-years'], queryFn: () => school.listAcademicYears() });
  const yearsData = yearsQuery.data ?? [];
  const currentYear = yearsData.find((y) => y.statut === 'ouverte');
  const classListQuery = useQuery({ queryKey: ['classes'], queryFn: () => classes.list() });

  // ══════════════════════════════════════════════════════════════════
  // ÉTAPE 1 : Clôture des résultats (from ClosureReadinessPage)
  // ══════════════════════════════════════════════════════════════════
  const readinessQuery = useQuery({
    queryKey: ['closure-readiness'],
    queryFn: () => academicResults.getClosureReadiness(),
    enabled: step === 1,
  });

  const readinessRows = useMemo(() => {
    const byId = new Map((readinessQuery.data ?? []).map((s) => [s.classId, s] as const));
    return (classListQuery.data ?? [])
      .map((c: ClassGroup) => ({
        classId: c.id,
        name: c.name,
        effectif: c.effectif,
        summary: byId.get(c.id) ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [readinessQuery.data, classListQuery.data]);

  function classReady(r: { effectif: number; summary: ClassClosureSummary | null }): boolean {
    return r.effectif > 0 && (r.summary?.decisions ?? 0) >= r.effectif;
  }
  const allReady = readinessRows.length > 0 && readinessRows.every(classReady);

  // Clôture résultats + passage exceptionnel
  const [atRisk, setAtRisk] = useState<(YearResult & { className: string })[]>([]);
  const [exceptionalDrafts, setExceptionalDrafts] = useState<Record<string, { checked: boolean; note: string }>>({});
  const [atRiskLoading, setAtRiskLoading] = useState(false);

  const closeResultsMutation = useMutation({
    mutationFn: (overrides: PromotionOverride[]) => academicResults.closeResultsYear(overrides),
  });

  async function loadAtRisk() {
    setAtRiskLoading(true);
    try {
      const allClasses = classListQuery.data ?? [];
      const perClass = await Promise.all(
        allClasses.map((c) =>
          academicResults.getClassYearResults(c.id).then((rows) => rows.map((row) => ({ ...row, className: c.name }))),
        ),
      );
      setAtRisk(perClass.flat().filter((row) => row.decision === 'redouble'));
      setExceptionalDrafts({});
    } catch {
      setError('Impossible de charger les résultats annuels.');
    } finally {
      setAtRiskLoading(false);
    }
  }

  async function confirmCloseResults() {
    if (!allReady) return;
    setError(null);
    await loadAtRisk();
  }

  async function executeCloseResults() {
    const overrides: PromotionOverride[] = atRisk
      .filter((row) => exceptionalDrafts[row.studentId]?.checked)
      .map((row) => ({
        studentId: row.studentId,
        classId: row.classId,
        moyenneAnnuelle: row.moyenneAnnuelle,
        decision: 'admis_exceptionnel',
        note: exceptionalDrafts[row.studentId]?.note ?? '',
      }));

    try {
      await closeResultsMutation.mutateAsync(overrides);
      queryClient.invalidateQueries({ queryKey: ['closure-readiness'] });
      setSuccess('Résultats clôturés.');
      setError(null);
      setStep(2);
    } catch (e: unknown) {
      setError(e instanceof AppError ? e.message : 'Clôture des résultats impossible.');
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // ÉTAPE 2 : Diplômés & Renvoyés (from GraduatesExpelledPage)
  // ══════════════════════════════════════════════════════════════════
  const graduatesQuery = useQuery({
    queryKey: ['graduates'],
    queryFn: () => academicResults.getGraduates(),
    enabled: step === 2,
  });
  const expelledQuery = useQuery({
    queryKey: ['expelled'],
    queryFn: () => students.getExpelled(),
    enabled: step === 2,
  });

  const gradCols: Column<YearResult>[] = [
    { key: 'nom', header: 'Élève', render: (r) => r.studentNom },
    { key: 'moyenne', header: 'Moyenne annuelle', align: 'right', render: (r) => r.moyenneAnnuelle.toFixed(2) },
    {
      key: 'mention',
      header: 'Mention',
      render: (r) => (r.diplomaMention ? <Badge tone="success">{MENTION_LABEL[r.diplomaMention]}</Badge> : '—'),
    },
  ];

  // ══════════════════════════════════════════════════════════════════
  // ÉTAPE 3 : Bascule N+1 (from BasculePage)
  // ══════════════════════════════════════════════════════════════════
  const srcYear = currentYear?.id ?? '';
  const dstYear = yearsData.find((y) => y.statut === 'planifiee')?.id ?? '';

  const studentsQuery = useQuery({ queryKey: ['students'], queryFn: () => students.list(), enabled: step === 3 });
  const nameOf = useMemo(() => {
    const map = new Map((studentsQuery.data ?? []).map((s) => [s.id, `${s.prenom} ${s.nom}`] as const));
    return (id: string) => map.get(id) ?? id;
  }, [studentsQuery.data]);

  const [template, setTemplate] = useState<ClassGroup[] | null>(null);
  const [selectedClasses, setSelectedClasses] = useState<Set<string>>(new Set());
  const [instantiated, setInstantiated] = useState<ClassGroup[] | null>(null);
  const [report, setReport] = useState<PromotionReport | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [assignedIds, setAssignedIds] = useState<Set<string>>(new Set());

  const loadTemplate = useMutation({
    mutationFn: () => classes.listByYear(srcYear),
    onSuccess: (cls) => {
      setTemplate(cls);
      setSelectedClasses(new Set(cls.map((c) => c.id)));
      setError(null);
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Chargement du gabarit impossible.'),
  });

  const instantiate = useMutation({
    mutationFn: () => {
      const defs = (template ?? [])
        .filter((c) => selectedClasses.has(c.id))
        .map((c) => ({ level: c.level, series: c.series, tag: c.tag, capacite: c.capacite, homeroomTeacherId: c.homeroomTeacherId }));
      return classes.instantiateYear(dstYear, defs);
    },
    onSuccess: (cls) => {
      setInstantiated(cls);
      setSuccess(`${cls.length} classe(s) créées dans la nouvelle année.`);
      setError(null);
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Instanciation impossible.'),
  });

  const applyDecisions = useMutation({
    mutationFn: async () => {
      const decisions = await academicResults.getPromotionDecisions(srcYear);
      return classes.applyPromotion({ fromYearId: srcYear, toYearId: dstYear, results: decisions });
    },
    onSuccess: (r) => {
      setReport(r);
      setSuccess(`Décisions appliquées : ${r.promotedCount} promu(s), ${r.retainedCount} redoublant(s), ${r.unplacedCount} à orienter.`);
      setError(null);
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Application des décisions impossible.'),
  });

  const targetClasses = useQuery({
    queryKey: ['classes-by-year', dstYear],
    queryFn: () => classes.listByYear(dstYear),
    enabled: Boolean(report && report.unplacedCount > 0 && dstYear),
  });

  const assign = useMutation({
    mutationFn: ({ studentId, classId }: { studentId: string; classId: string }) => classes.enroll(classId, studentId),
    onSuccess: (_void, vars) => setAssignedIds((prev) => new Set(prev).add(vars.studentId)),
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Affectation impossible.'),
  });

  const pendingUnplaced = (report?.unplaced ?? []).filter((u) => !assignedIds.has(u.studentId));

  // ══════════════════════════════════════════════════════════════════
  // ÉTAPE 4 : Bilan de clôture (from BilanCloturePage)
  // ══════════════════════════════════════════════════════════════════
  const bilanQuery = useQuery({
    queryKey: ['bilan-annuel'],
    queryFn: () => bilanAnnuel.getBilan(),
    enabled: step === 4,
  });
  const recoveryQuery = useQuery({
    queryKey: ['school-recovery'],
    queryFn: () => paymentConfig.getSchoolRecovery(),
    enabled: step === 4,
  });

  const closeSchoolYear = useMutation({
    mutationFn: () => school.closeAcademicYear(currentYear!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academic-years'] });
      setSuccess('Année scolaire clôturée avec succès.');
      setError(null);
    },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : 'Clôture impossible.'),
  });

  const CHANNEL_LABEL: Record<string, string> = {
    WAVE: 'Wave', ORANGE_MONEY: 'Orange Money', CASH: 'Espèces',
    CHEQUE: 'Chèque', VIREMENT_BANCAIRE: 'Virement bancaire', BANK_CARD: 'Carte bancaire',
  };

  return (
    <div>
      <PageHeader
        title="Clôture de l'année scolaire"
        subtitle={currentYear ? `Année ${currentYear.label}` : 'Aucune année ouverte'}
        action={<Button variant="ghost" onClick={() => navigate('/annee-scolaire')}>← Retour</Button>}
      />

      {/* Stepper */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24 }}>
        {([1, 2, 3, 4] as Step[]).map((s) => (
          <button
            key={s}
            onClick={() => s < step && setStep(s)}
            style={{
              flex: 1,
              padding: '10px 12px',
              fontSize: 13,
              fontWeight: s === step ? 700 : 400,
              background: s < step ? 'var(--color-success-bg, #e6f7e6)' : s === step ? 'var(--color-primary-bg, #e6f0ff)' : 'var(--color-bg-muted, #f5f5f5)',
              color: s <= step ? 'var(--color-text)' : 'var(--color-text-muted)',
              border: s === step ? '2px solid var(--color-primary, #2563eb)' : '1px solid var(--color-border)',
              borderRadius: 8,
              cursor: s < step ? 'pointer' : 'default',
            }}
          >
            {s < step ? '✓ ' : ''}{STEP_LABELS[s]}
          </button>
        ))}
      </div>

      {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, marginBottom: 12 }}>{error}</p> : null}
      {success ? <p style={{ color: 'var(--color-success)', fontSize: 13, marginBottom: 12 }}>{success}</p> : null}

      {/* ═════ ÉTAPE 1 ═════ */}
      {step === 1 ? (
        <>
          <Card style={{ marginBottom: 16 }}>
            <CardHeader title="Pré-clôture par classe" />
            <StateView loading={readinessQuery.isLoading || classListQuery.isLoading} error={readinessQuery.error ?? classListQuery.error} empty={readinessRows.length === 0}>
              <Table
                columns={[
                  { key: 'classe', header: 'Classe', render: (r) => <strong>{r.name}</strong> },
                  { key: 'effectif', header: 'Effectif', align: 'right', render: (r) => r.effectif },
                  { key: 'decisions', header: 'Décisions', align: 'right', render: (r) => `${r.summary?.decisions ?? 0} / ${r.effectif}` },
                  { key: 'promus', header: 'Promus', align: 'right', render: (r) => r.summary?.promoted ?? 0 },
                  { key: 'redoublants', header: 'Redoublants', align: 'right', render: (r) => r.summary?.retained ?? 0 },
                  { key: 'diplomes', header: 'Diplômés', align: 'right', render: (r) => r.summary?.graduated ?? 0 },
                  { key: 'exclus', header: 'Exclus', align: 'right', render: (r) => r.summary?.excluded ?? 0 },
                  { key: 'etat', header: 'État', render: (r) => classReady(r) ? <Badge tone="success">Prête</Badge> : <Badge tone="warning">En attente</Badge> },
                ] as Column<typeof readinessRows[0]>[]}
                rows={readinessRows}
                rowKey={(r) => r.classId}
              />
            </StateView>
          </Card>

          {atRisk.length > 0 || atRiskLoading ? (
            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Passages exceptionnels" />
              <div style={{ padding: '4px 24px 16px' }}>
                {atRiskLoading ? (
                  <p className="text-body text-muted">Vérification des moyennes annuelles…</p>
                ) : atRisk.length === 0 ? (
                  <p style={{ fontSize: 13.5 }}>Tous les élèves seront promus selon le calcul automatique.</p>
                ) : (
                  <>
                    <p className="text-sm text-muted" style={{ marginBottom: 14 }}>
                      {atRisk.length} élève(s) en dessous de la moyenne de passage — cochez pour accorder un passage exceptionnel.
                    </p>
                    <div className="flex-col gap-12">
                      {atRisk.map((row) => {
                        const draft = exceptionalDrafts[row.studentId] ?? { checked: false, note: '' };
                        return (
                          <div key={row.studentId} style={{ padding: 12, border: '1px solid var(--color-border)', borderRadius: 10 }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={draft.checked}
                                onChange={(e) => setExceptionalDrafts((prev) => ({ ...prev, [row.studentId]: { ...draft, checked: e.target.checked } }))}
                              />
                              <span style={{ fontWeight: 600 }}>{row.studentNom}</span>
                              <span className="text-muted">— {row.className} — moyenne {row.moyenneAnnuelle.toFixed(2)}/20</span>
                            </label>
                            {draft.checked ? (
                              <div style={{ marginTop: 8 }}>
                                <Field label="Note du directeur (optionnel)">
                                  <Textarea
                                    rows={2}
                                    value={draft.note}
                                    onChange={(e) => setExceptionalDrafts((prev) => ({ ...prev, [row.studentId]: { ...draft, note: e.target.value } }))}
                                  />
                                </Field>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </Card>
          ) : null}

          <div className="flex gap-8">
            {atRisk.length > 0 ? (
              <Button variant="primary" loading={closeResultsMutation.isPending} onClick={executeCloseResults}>
                Clôturer les résultats et passer à l'étape suivante
              </Button>
            ) : (
              <Button variant="primary" disabled={!allReady} loading={atRiskLoading} onClick={confirmCloseResults}>
                Vérifier et clôturer les résultats
              </Button>
            )}
          </div>
        </>
      ) : null}

      {/* ═════ ÉTAPE 2 ═════ */}
      {step === 2 ? (
        <>
          <Card style={{ marginBottom: 16 }}>
            <CardHeader title="Diplômés" />
            <StateView loading={graduatesQuery.isLoading} error={graduatesQuery.error} empty={graduatesQuery.data?.length === 0} emptyLabel="Aucun diplômé.">
              <Table columns={gradCols} rows={graduatesQuery.data ?? []} rowKey={(r) => r.id} />
            </StateView>
          </Card>

          <Card style={{ marginBottom: 16 }}>
            <CardHeader title="Renvoyés" />
            <StateView loading={expelledQuery.isLoading} error={expelledQuery.error} empty={expelledQuery.data?.length === 0} emptyLabel="Aucun renvoyé.">
              <Table
                columns={[
                  { key: 'nom', header: 'Élève', render: (s) => `${s.prenom} ${s.nom}` },
                  { key: 'classe', header: 'Classe', render: (s) => s.classe },
                ] as Column<any>[]}
                rows={expelledQuery.data ?? []}
                rowKey={(s) => s.id}
              />
            </StateView>
          </Card>

          <Button variant="primary" onClick={() => setStep(3)}>
            Continuer → Bascule N+1
          </Button>
        </>
      ) : null}

      {/* ═════ ÉTAPE 3 ═════ */}
      {step === 3 ? (
        <>
          <Card style={{ marginBottom: 16 }}>
            <CardHeader
              title="1. Classes de la nouvelle année"
              action={
                <Button variant="ghost" size="sm" disabled={!srcYear} loading={loadTemplate.isPending} onClick={() => loadTemplate.mutate()}>
                  Charger le gabarit
                </Button>
              }
            />
            <div style={{ padding: '4px 24px 16px' }}>
              {template === null ? (
                <p className="text-body text-muted">
                  Chargez les classes de l'année source pour créer les classes de la nouvelle année.
                </p>
              ) : (
                <>
                  <div className="flex-col gap-8" style={{ marginBottom: 12 }}>
                    {template.map((c) => (
                      <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                        <input
                          type="checkbox"
                          checked={selectedClasses.has(c.id)}
                          onChange={() =>
                            setSelectedClasses((prev) => {
                              const next = new Set(prev);
                              if (next.has(c.id)) next.delete(c.id);
                              else next.add(c.id);
                              return next;
                            })
                          }
                        />
                        {c.name} <span className="text-muted">· capacité {c.capacite}</span>
                      </label>
                    ))}
                  </div>
                  <Button variant="primary" disabled={!dstYear || selectedClasses.size === 0} loading={instantiate.isPending} onClick={() => instantiate.mutate()}>
                    Instancier {selectedClasses.size} classe(s)
                  </Button>
                  {instantiated ? (
                    <p style={{ fontSize: 12.5, color: 'var(--color-success)', marginTop: 10 }}>
                      {instantiated.length} classe(s) prête(s) dans l'année cible.
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </Card>

          <Card style={{ marginBottom: 16 }}>
            <CardHeader title="2. Décisions de passage" />
            <div style={{ padding: '4px 24px 16px' }}>
              <p className="text-sm text-muted" style={{ marginBottom: 12 }}>
                Déplace chaque élève promu vers la classe correspondante de la nouvelle année.
              </p>
              <Button variant="primary" disabled={!srcYear || !dstYear || !instantiated} loading={applyDecisions.isPending} onClick={() => applyDecisions.mutate()}>
                Appliquer les décisions
              </Button>
              {report ? (
                <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                  <Badge tone="success">{report.promotedCount} promus</Badge>
                  <Badge tone="info">{report.retainedCount} redoublants</Badge>
                  <Badge tone={report.unplacedCount > 0 ? 'warning' : 'neutral'}>{report.unplacedCount} à orienter</Badge>
                </div>
              ) : null}
            </div>
          </Card>

          {report && report.unplacedCount > 0 ? (
            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="3. Orientation" />
              <StateView loading={targetClasses.isLoading} error={targetClasses.error} empty={pendingUnplaced.length === 0}>
                <Table
                  columns={[
                    { key: 'eleve', header: 'Élève', render: (u) => <strong>{nameOf(u.studentId)}</strong> },
                    { key: 'origine', header: 'Classe d'origine', render: (u) => u.fromClassName },
                    { key: 'motif', header: 'Motif', render: (u) => <Badge tone="warning">{REASON_LABEL[u.reason]}</Badge> },
                    {
                      key: 'cible',
                      header: 'Classe N+1',
                      render: (u) => (
                        <Select value={picked[u.studentId] ?? ''} onChange={(e) => setPicked((prev) => ({ ...prev, [u.studentId]: e.target.value }))}>
                          <option value="">— choisir —</option>
                          {(targetClasses.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </Select>
                      ),
                    },
                    {
                      key: 'action',
                      header: '',
                      align: 'right',
                      render: (u) => (
                        <Button size="sm" variant="primary" disabled={!picked[u.studentId]} loading={assign.isPending && assign.variables?.studentId === u.studentId} onClick={() => assign.mutate({ studentId: u.studentId, classId: picked[u.studentId] })}>
                          Affecter
                        </Button>
                      ),
                    },
                  ] as Column<UnplacedStudent>[]}
                  rows={pendingUnplaced}
                  rowKey={(u) => u.studentId}
                />
              </StateView>
            </Card>
          ) : null}

          <Button variant="primary" onClick={() => { setSuccess(null); setError(null); setStep(4); }}>
            Continuer → Bilan de clôture
          </Button>
        </>
      ) : null}

      {/* ═════ ÉTAPE 4 ═════ */}
      {step === 4 ? (
        <>
          <StateView loading={bilanQuery.isLoading || recoveryQuery.isLoading} error={bilanQuery.error ?? recoveryQuery.error}>
            {bilanQuery.data ? (
              <Card style={{ marginBottom: 16 }}>
                <CardHeader title="Bilan académique" />
                <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap' }}>
                  <Stat label="Effectif" value={String(bilanQuery.data.effectif.valeurActuelle)} />
                  <Stat label="Taux de réussite" value={pct(bilanQuery.data.tauxReussite.valeurActuelle)} />
                  <Stat label="Moyenne générale" value={`${bilanQuery.data.moyenneGenerale.valeurActuelle}/20`} />
                  <Stat label="Mentions" value={String(bilanQuery.data.mentions)} />
                  <Stat label="Présence" value={pct(bilanQuery.data.tauxPresence.valeurActuelle)} />
                </div>
              </Card>
            ) : null}

            {recoveryQuery.data ? (
              <Card style={{ marginBottom: 16 }}>
                <CardHeader title="Bilan comptable" />
                <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap' }}>
                  <Stat label="Attendu" value={fmtXOF(recoveryQuery.data.totalExpectedFcfa)} />
                  <Stat label="Encaissé" value={fmtXOF(recoveryQuery.data.totalCollectedFcfa)} />
                  <Stat label="Reste" value={fmtXOF(recoveryQuery.data.totalRemainingFcfa)} />
                  <Stat label="Taux de recouvrement" value={pct(recoveryQuery.data.collectionRate)} />
                </div>
                <div style={{ display: 'flex', gap: 8, padding: '0 24px 16px', flexWrap: 'wrap' }}>
                  <Badge tone="success">{recoveryQuery.data.paidStudents} soldés</Badge>
                  <Badge tone="warning">{recoveryQuery.data.overdueStudents} en retard</Badge>
                </div>
              </Card>
            ) : null}

            {recoveryQuery.data ? (
              <Card style={{ marginBottom: 16 }}>
                <CardHeader title="Encaissements par canal" />
                <StateView empty={Object.keys(recoveryQuery.data.byChannel).length === 0}>
                  <Table
                    columns={[
                      { key: 'canal', header: 'Canal', render: (r) => CHANNEL_LABEL[r.canal] ?? r.canal },
                      { key: 'montant', header: 'Encaissé', align: 'right', render: (r) => fmtXOF(r.montant) },
                    ] as Column<{ canal: string; montant: number }>[]}
                    rows={Object.entries(recoveryQuery.data.byChannel).sort((a, b) => b[1] - a[1]).map(([canal, montant]) => ({ canal, montant }))}
                    rowKey={(r) => r.canal}
                  />
                </StateView>
              </Card>
            ) : null}
          </StateView>

          <Button
            variant="primary"
            loading={closeSchoolYear.isPending}
            onClick={async () => {
              if (
                await confirm({
                  title: 'Clôturer l'année scolaire',
                  message: `Clôturer définitivement l'année ${currentYear?.label} ? Cette action est irréversible.`,
                  danger: true,
                })
              ) {
                closeSchoolYear.mutate();
              }
            }}
          >
            Clôturer l'année scolaire définitivement
          </Button>

          {closeSchoolYear.isSuccess ? (
            <div style={{ marginTop: 16 }}>
              <Button variant="secondary" onClick={() => navigate('/annee-scolaire')}>
                Retour à l'historique des années
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
