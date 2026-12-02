import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DateInput,
  Field,
  Input,
  Select,
  StateView,
  Textarea,
  Table,
  useConfirm,
  type Column,
} from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import type { Mention, RolloverReport } from '@/types/domain';

type Unplaced = RolloverReport['unplaced'][number];

const REASON_LABEL: Record<string, string> = {
  ORIENTATION_NEEDED: 'À orienter (palier)',
  NO_TARGET_CLASS: 'Classe cible manquante',
  LAST_LEVEL: 'Fin de cycle',
};

/** "2025-2026" → "2026-2027" (incrémente les deux millésimes). */
function nextLabel(label: string): string {
  const m = label.match(/(\d{4})\D+(\d{4})/);
  if (!m) return '';
  return `${Number(m[1]) + 1}-${Number(m[2]) + 1}`;
}

/** dd/mm/yyyy → yyyy-mm-dd décalé de +1 an (valeur par défaut DateInput). */
function shiftIso(fr: string): string {
  const p = fr.split('/');
  if (p.length !== 3) return '';
  const [d, m, y] = p;
  const yy = Number(y) + 1;
  return `${yy}-${(m ?? '').padStart(2, '0')}-${(d ?? '').padStart(2, '0')}`;
}

/** Mention de diplôme par défaut, déduite de la moyenne annuelle. */
function mentionFromAvg(m: number): Mention {
  return m >= 16 ? 'excellent' : m >= 14 ? 'tres_bien' : m >= 12 ? 'bien' : m >= 11 ? 'assez_bien' : 'passable';
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ minWidth: 150, padding: '10px 14px', border: '1px solid var(--color-border)', borderRadius: 10 }}>
      <div className="text-xs text-muted">{label}</div>
      <div style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>{value}</div>
    </div>
  );
}

/**
 * Clôture-bascule en une seule action : clôturer l’année en cours ouvre la
 * suivante (classes recréées, élèves promus). Le directeur confirme un aperçu
 * chiffré ; les redoublants peuvent être cochés pour un passage exceptionnel.
 */
export default function CloseYearRollover() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { school, students, classes, academicResults } = useServices();

  const yearsQuery = useQuery({ queryKey: ['academic-years'], queryFn: () => school.listAcademicYears() });
  const openYear = yearsQuery.data?.find((y) => y.statut === 'ouverte');

  const previewQuery = useQuery({
    queryKey: ['rollover-preview', openYear?.id],
    queryFn: () => school.previewRollover(openYear!.id),
    enabled: Boolean(openYear),
  });
  const preview = previewQuery.data;

  // ── Diplômés de fin de cycle (classes de Terminale) ──────────────
  const classesByYearQuery = useQuery({
    queryKey: ['classes-by-year', openYear?.id],
    queryFn: () => classes.listByYear(openYear!.id),
    enabled: Boolean(openYear),
  });
  const terminaleClasses = useMemo(
    () => (classesByYearQuery.data ?? []).filter((c) => c.level === 'Terminale'),
    [classesByYearQuery.data],
  );
  const terminaleIds = terminaleClasses.map((c) => c.id).join(',');
  const gradsQuery = useQuery({
    queryKey: ['terminale-results', openYear?.id, terminaleIds],
    queryFn: async () => {
      const lists = await Promise.all(
        terminaleClasses.map((c) =>
          academicResults.getClassYearResults(c.id).then((rs) =>
            rs.map((r) => ({ ...r, _classId: c.id, _className: c.name })),
          ),
        ),
      );
      return lists.flat();
    },
    enabled: terminaleClasses.length > 0,
  });

  const studentsQuery = useQuery({ queryKey: ['students'], queryFn: () => students.list() });
  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classes.list() });

  const nameOf = useMemo(() => {
    const map = new Map((studentsQuery.data ?? []).map((s) => [s.id, `${s.prenom} ${s.nom}`] as const));
    return (id: string) => map.get(id) ?? id;
  }, [studentsQuery.data]);
  const classNameOf = useMemo(() => {
    const map = new Map((classesQuery.data ?? []).map((c) => [c.id, c.name] as const));
    return (id: string) => map.get(id) ?? '—';
  }, [classesQuery.data]);

  // ── Formulaire de la nouvelle année ──────────────────────────────
  const [label, setLabel] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [copyPeriod, setCopyPeriod] = useState(true);
  const [copySubjects, setCopySubjects] = useState(true);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [report, setReport] = useState<RolloverReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dip, setDip] = useState<Record<string, { diplome: boolean; mention: Mention | null }>>({});
  const diplomaMutation = useMutation({
    mutationFn: (v: { studentId: string; classId: string; diplome: boolean; diplomaMention: Mention | null }) =>
      academicResults.setDiploma(v.studentId, v.classId, { diplome: v.diplome, diplomaMention: v.diplomaMention }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terminale-results'] });
      queryClient.invalidateQueries({ queryKey: ['graduates'] });
      if (openYear) queryClient.invalidateQueries({ queryKey: ['rollover-preview', openYear.id] });
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Diplôme non enregistré.'),
  });
  function saveDiploma(studentId: string, classId: string, next: { diplome: boolean; mention: Mention | null }) {
    setDip((prev) => ({ ...prev, [studentId]: next }));
    diplomaMutation.mutate({ studentId, classId, diplome: next.diplome, diplomaMention: next.diplome ? next.mention : null });
  }

  useEffect(() => {
    if (openYear && !label) {
      setLabel(nextLabel(openYear.label));
      setStart(shiftIso(openYear.dateDebut));
      setEnd(shiftIso(openYear.dateFin));
    }
  }, [openYear, label]);

  const atRiskClassOf = useMemo(() => {
    const map = new Map((preview?.atRisk ?? []).map((a) => [a.studentId, a.classId] as const));
    return (id: string) => map.get(id) ?? '';
  }, [preview?.atRisk]);

  function toggle(id: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const rolloverMutation = useMutation({
    mutationFn: () =>
      school.closeAndRollover(openYear!.id, {
        newYearLabel: label.trim(),
        newYearStartDate: start,
        newYearEndDate: end,
        copyPeriodConfig: copyPeriod,
        copySubjects,
        exceptionalPromotions: [...checked].map((id) => ({
          studentId: id,
          classId: atRiskClassOf(id),
          note: notes[id]?.trim() || undefined,
        })),
      }),
    onSuccess: (r) => {
      setReport(r);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['academic-years'] });
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Clôture impossible.'),
  });

  async function onConfirm() {
    setError(null);
    if (!label.trim() || !start || !end) {
      setError('Renseignez le libellé et les dates de la nouvelle année.');
      return;
    }
    if (!preview) return;
    const promus = preview.promotedCount + checked.size;
    const redoublants = Math.max(0, preview.retainedCount - checked.size);
    const ok = await confirm({
      title: 'Clôturer l’année scolaire',
      danger: true,
      message:
        `Action irréversible. L’année ${openYear!.label} sera clôturée et ${label.trim()} ouverte :\n` +
        `• ${preview.classesToRecreate} classe(s) recréée(s)\n` +
        `• ${promus} élève(s) promu(s) en classe supérieure\n` +
        `• ${redoublants} redoublant(s) maintenu(s)\n` +
        (preview.graduatedCount ? `• ${preview.graduatedCount} diplômé(s) de fin de cycle\n` : '') +
        `Les dossiers scolaires (notes, assiduité, paiements) repartent à zéro pour la nouvelle année. Continuer ?`,
    });
    if (ok) rolloverMutation.mutate();
  }

  // ── Orientation des non-placés (report) ──────────────────────────
  const targetClassesQuery = useQuery({
    queryKey: ['classes-by-year', report?.newYearId],
    queryFn: () => classes.listByYear(report!.newYearId),
    enabled: Boolean(report && report.unplacedCount > 0),
  });
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [assigned, setAssigned] = useState<Set<string>>(new Set());
  const assign = useMutation({
    mutationFn: ({ studentId, classId }: { studentId: string; classId: string }) => classes.enroll(classId, studentId),
    onSuccess: (_v, vars) => setAssigned((prev) => new Set(prev).add(vars.studentId)),
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Affectation impossible.'),
  });
  const pendingUnplaced = (report?.unplaced ?? []).filter((u) => !assigned.has(u.studentId));

  // ══════════════════════════════════════════════════════════════════
  if (!yearsQuery.isLoading && !openYear) {
    return (
      <div>
        <PageHeader title="Clôturer l’année scolaire" action={<Button variant="ghost" onClick={() => navigate('/annee-scolaire')}>← Retour</Button>} />
        <Card>
          <div style={{ padding: 24 }}>
            <p className="text-body text-muted">
              Aucune année scolaire n’est actuellement ouverte. Ouvrez d’abord une année depuis « Année scolaire ».
            </p>
          </div>
        </Card>
      </div>
    );
  }

  // ── Rapport final ────────────────────────────────────────────────
  if (report) {
    return (
      <div>
        <PageHeader
          title="Année clôturée"
          subtitle={`${openYear?.label ?? ''} → ${report.newYearLabel}`}
          action={<Button variant="primary" onClick={() => navigate('/annee-scolaire')}>Terminer</Button>}
        />
        <Card style={{ marginBottom: 16 }}>
          <CardHeader title={`Nouvelle année ${report.newYearLabel} ouverte`} />
          <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap' }}>
            <Stat label="Classes recréées" value={String(report.classesCreated)} />
            <Stat label="Promus" value={String(report.promotedCount)} />
            <Stat label="Redoublants" value={String(report.retainedCount)} />
            <Stat label="Diplômés" value={String(report.graduatedCount)} />
            <Stat label="À orienter" value={String(report.unplacedCount)} />
          </div>
        </Card>

        {report.unplacedCount > 0 ? (
          <Card style={{ marginBottom: 16 }}>
            <CardHeader title="Orientation des élèves aux paliers" />
            <StateView loading={targetClassesQuery.isLoading} error={targetClassesQuery.error} empty={pendingUnplaced.length === 0} emptyLabel="Tous les élèves ont été orientés.">
              <Table
                columns={[
                  { key: 'eleve', header: 'Élève', render: (u) => <strong>{nameOf(u.studentId)}</strong> },
                  { key: 'origine', header: 'Classe d’origine', render: (u) => u.fromClassName },
                  { key: 'motif', header: 'Motif', render: (u) => <Badge tone="warning">{REASON_LABEL[u.reason] ?? u.reason}</Badge> },
                  {
                    key: 'cible',
                    header: `Classe ${report.newYearLabel}`,
                    render: (u) => (
                      <Select value={picked[u.studentId] ?? ''} onChange={(e) => setPicked((prev) => ({ ...prev, [u.studentId]: e.target.value }))}>
                        <option value="">— choisir —</option>
                        {(targetClassesQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </Select>
                    ),
                  },
                  {
                    key: 'action',
                    header: '',
                    align: 'right',
                    render: (u) => (
                      <Button size="sm" variant="primary" disabled={!picked[u.studentId]} loading={assign.isPending && assign.variables?.studentId === u.studentId} onClick={() => assign.mutate({ studentId: u.studentId, classId: picked[u.studentId] ?? '' })}>
                        Affecter
                      </Button>
                    ),
                  },
                ] as Column<Unplaced>[]}
                rows={pendingUnplaced}
                rowKey={(u) => u.studentId}
              />
            </StateView>
          </Card>
        ) : null}

        <Card>
          <div style={{ padding: 16 }}>
            <p className="text-sm text-muted" style={{ margin: 0 }}>
              Promotion exceptionnelle tardive : un redoublant peut être fait passer en classe supérieure à tout moment
              depuis la fiche de sa classe (onglet « Élèves » → changer de classe), sans attendre une nouvelle clôture.
            </p>
            {error ? <p className="form-error" style={{ marginTop: 10 }}>{error}</p> : null}
          </div>
        </Card>
      </div>
    );
  }

  // ── Écran de préparation / confirmation ──────────────────────────
  return (
    <div>
      <PageHeader
        title="Clôturer l’année scolaire"
        subtitle={openYear ? `Année en cours : ${openYear.label}` : ''}
        action={<Button variant="ghost" onClick={() => navigate('/annee-scolaire')}>← Retour</Button>}
      />

      <StateView loading={yearsQuery.isLoading || previewQuery.isLoading} error={yearsQuery.error ?? previewQuery.error}>
        {preview ? (
          <>
            {!preview.ready ? (
              <Card style={{ marginBottom: 16 }}>
                <div style={{ padding: 16 }}>
                  <Badge tone="warning">Pré-clôture incomplète</Badge>
                  <p className="text-sm text-muted" style={{ marginTop: 8, marginBottom: 0 }}>
                    {preview.readinessMessage ?? 'Les décisions de passage ne sont pas toutes arrêtées.'}
                  </p>
                </div>
              </Card>
            ) : null}

            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Aperçu de la bascule" />
              <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap' }}>
                <Stat label="Classes recréées" value={String(preview.classesToRecreate)} />
                <Stat label="Promus (auto)" value={String(preview.promotedCount)} />
                <Stat label="Redoublants" value={String(preview.retainedCount)} />
                <Stat label="Diplômés" value={String(preview.graduatedCount)} />
                <Stat label="Passages exceptionnels" value={String(checked.size)} />
              </div>
            </Card>

            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Nouvelle année scolaire" />
              <div style={{ display: 'flex', gap: 16, padding: '12px 24px', flexWrap: 'wrap', alignItems: 'end' }}>
                <Field label="Libellé" required>
                  <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. 2026-2027" />
                </Field>
                <Field label="Date de début" required>
                  <DateInput value={start} onChange={(e) => setStart(e.target.value)} />
                </Field>
                <Field label="Date de fin" required>
                  <DateInput value={end} onChange={(e) => setEnd(e.target.value)} />
                </Field>
              </div>
              <div style={{ display: 'flex', gap: 20, padding: '0 24px 16px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                  <input type="checkbox" checked={copyPeriod} onChange={(e) => setCopyPeriod(e.target.checked)} />
                  Reprendre les périodes & pondérations
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                  <input type="checkbox" checked={copySubjects} onChange={(e) => setCopySubjects(e.target.checked)} />
                  Reprendre les matières & coefficients
                </label>
              </div>
            </Card>

            {preview.atRisk.length > 0 ? (
              <Card style={{ marginBottom: 16 }}>
                <CardHeader title="Passages exceptionnels" />
                <div style={{ padding: '4px 24px 16px' }}>
                  <p className="text-sm text-muted" style={{ marginBottom: 14 }}>
                    {preview.atRisk.length} élève(s) sous le seuil de passage redoublent par défaut. Cochez pour accorder
                    un passage exceptionnel — l’élève sera placé directement en classe supérieure.
                  </p>
                  <div className="flex-col gap-12">
                    {preview.atRisk.map((a) => {
                      const on = checked.has(a.studentId);
                      return (
                        <div key={a.studentId} style={{ padding: 12, border: '1px solid var(--color-border)', borderRadius: 10 }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                            <input type="checkbox" checked={on} onChange={() => toggle(a.studentId)} />
                            <span style={{ fontWeight: 600 }}>{nameOf(a.studentId)}</span>
                            <span className="text-muted">— {classNameOf(a.classId)} — moyenne {a.annualAverage.toFixed(2)}/20</span>
                          </label>
                          {on ? (
                            <div style={{ marginTop: 8 }}>
                              <Field label="Note du directeur (optionnel)">
                                <Textarea
                                  rows={2}
                                  value={notes[a.studentId] ?? ''}
                                  onChange={(e) => setNotes((prev) => ({ ...prev, [a.studentId]: e.target.value }))}
                                />
                              </Field>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Card>
            ) : null}

            {terminaleClasses.length > 0 ? (
              <Card style={{ marginBottom: 16 }}>
                <CardHeader title="Diplômés — fin de cycle (Terminale)" />
                <div style={{ padding: '4px 24px 16px' }}>
                  <p className="text-sm text-muted" style={{ marginBottom: 14 }}>
                    Arrêtez les diplômes des classes de Terminale avant de clôturer. Par défaut, un élève ayant la moyenne
                    (≥ 10) est diplômé ; décochez pour un échec. Enregistré immédiatement, modifiable à tout moment.
                  </p>
                  <StateView
                    loading={gradsQuery.isLoading}
                    error={gradsQuery.error}
                    empty={(gradsQuery.data ?? []).length === 0}
                    emptyLabel="Aucun résultat de Terminale pour cette année."
                  >
                    <div className="flex-col gap-12">
                      {(gradsQuery.data ?? []).map((r) => {
                        const cur = dip[r.studentId] ?? {
                          diplome: r.diplome ?? r.moyenneAnnuelle >= 10,
                          mention: r.diplomaMention ?? mentionFromAvg(r.moyenneAnnuelle),
                        };
                        const saving = diplomaMutation.isPending && diplomaMutation.variables?.studentId === r.studentId;
                        return (
                          <div key={r.studentId} style={{ padding: 12, border: '1px solid var(--color-border)', borderRadius: 10 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={cur.diplome}
                                  onChange={(e) => saveDiploma(r.studentId, r._classId, { diplome: e.target.checked, mention: cur.mention })}
                                />
                                <span style={{ fontWeight: 600 }}>{r.studentNom}</span>
                              </label>
                              <span className="text-muted">— {r._className} — moyenne {r.moyenneAnnuelle.toFixed(2)}/20</span>
                              {cur.diplome ? (
                                <Select
                                  value={cur.mention ?? 'passable'}
                                  onChange={(e) => saveDiploma(r.studentId, r._classId, { diplome: true, mention: e.target.value as Mention })}
                                >
                                  <option value="passable">Passable</option>
                                  <option value="assez_bien">Assez bien</option>
                                  <option value="bien">Bien</option>
                                  <option value="tres_bien">Très bien</option>
                                  <option value="excellent">Excellent</option>
                                </Select>
                              ) : (
                                <Badge tone="danger">Non diplômé</Badge>
                              )}
                              {saving ? <span className="text-xs text-muted">enregistrement…</span> : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </StateView>
                </div>
              </Card>
            ) : null}

            {error ? <p className="form-error" style={{ marginBottom: 12 }}>{error}</p> : null}

            <Button variant="primary" loading={rolloverMutation.isPending} onClick={onConfirm}>
              Clôturer {openYear?.label} et ouvrir {label || 'la nouvelle année'}
            </Button>
          </>
        ) : null}
      </StateView>
    </div>
  );
}
