import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Segmented, StateView, Table, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { fmtXOF } from '@/utils/format';
import type { ClassGroup, NiveauReussite, Student, YearResult } from '@/types/domain';

const MENTION_LABEL: Record<string, string> = {
  excellent: 'Excellent',
  tres_bien: 'Très bien',
  bien: 'Bien',
  assez_bien: 'Assez bien',
  passable: 'Passable',
  insuffisant: 'Insuffisant',
};

const DECISION_LABELS: Record<string, string> = {
  admis: 'Admis(e)',
  admis_exceptionnel: 'Admis(e) à titre exceptionnel',
  redouble: 'Redouble',
  exclu: 'Exclu(e)',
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

type Tab = 'academique' | 'rh' | 'finances' | 'documents' | 'diplomes';

/**
 * Détail d'une année scolaire clôturée.
 *
 * Onglets : Académique · RH · Finances · Documents · Diplômés & Renvoyés.
 * Drill-down : classe → élèves → bulletins.
 */
export default function ClosedYearDetailPage() {
  const { yearId } = useParams<{ yearId: string }>();
  const navigate = useNavigate();
  const { school, bilanAnnuel, paymentConfig, classes, academicResults, students, teachers, leaves, signatures } =
    useServices();

  const [tab, setTab] = useState<Tab>('academique');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  // ── Données communes ──────────────────────────────────────────────
  const yearQuery = useQuery({
    queryKey: ['academic-years'],
    queryFn: () => school.listAcademicYears(),
    select: (all) => all.find((y) => y.id === yearId),
  });
  const year = yearQuery.data;

  const classesQuery = useQuery({
    queryKey: ['classes-by-year', yearId],
    queryFn: () => classes.listByYear(yearId!),
    enabled: Boolean(yearId),
  });

  // ── Onglet Académique ─────────────────────────────────────────────
  const bilanQuery = useQuery({
    queryKey: ['bilan-annuel'],
    queryFn: () => bilanAnnuel.getBilan(),
    enabled: tab === 'academique',
  });

  const yearResultsQuery = useQuery({
    queryKey: ['year-results-class', selectedClassId],
    queryFn: () => academicResults.getClassYearResults(selectedClassId!),
    enabled: tab === 'academique' && Boolean(selectedClassId),
  });

  // ── Onglet Finances ───────────────────────────────────────────────
  const recoveryQuery = useQuery({
    queryKey: ['school-recovery'],
    queryFn: () => paymentConfig.getSchoolRecovery(),
    enabled: tab === 'finances',
  });

  // ── Onglet RH ─────────────────────────────────────────────────────
  const teachersQuery = useQuery({
    queryKey: ['teachers'],
    queryFn: () => teachers.list(),
    enabled: tab === 'rh',
  });
  const leavesQuery = useQuery({
    queryKey: ['leaves'],
    queryFn: () => leaves.list(),
    enabled: tab === 'rh',
  });

  // ── Onglet Documents ──────────────────────────────────────────────
  const signedDocsQuery = useQuery({
    queryKey: ['signed-bulletins'],
    queryFn: () => signatures.listDocuments(),
    enabled: tab === 'documents',
  });

  // ── Onglet Diplômés / Renvoyés ────────────────────────────────────
  const graduatesQuery = useQuery({
    queryKey: ['graduates'],
    queryFn: () => academicResults.getGraduates(),
    enabled: tab === 'diplomes',
  });
  const expelledQuery = useQuery({
    queryKey: ['expelled'],
    queryFn: () => students.getExpelled(),
    enabled: tab === 'diplomes',
  });

  // ── Colonnes ──────────────────────────────────────────────────────
  const classCols: Column<ClassGroup>[] = [
    { key: 'nom', header: 'Classe', render: (c) => <strong>{c.name}</strong> },
    { key: 'effectif', header: 'Effectif', align: 'right', render: (c) => c.effectif },
    { key: 'capacite', header: 'Capacité', align: 'right', render: (c) => c.capacite },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (c) => (
        <Button variant="ghost" size="sm" onClick={() => setSelectedClassId(c.id)}>
          Voir les résultats
        </Button>
      ),
    },
  ];

  const yearResultCols: Column<YearResult>[] = [
    { key: 'rang', header: 'Rang', render: (r) => <strong>{r.rangClasse}</strong> },
    { key: 'nom', header: 'Élève', render: (r) => r.studentNom },
    {
      key: 'moyenne',
      header: 'Moyenne annuelle',
      align: 'right',
      render: (r) => `${r.moyenneAnnuelle.toFixed(2)}/20`,
    },
    {
      key: 'mention',
      header: 'Mention',
      render: (r) => <Badge tone="neutral">{MENTION_LABEL[r.mention] ?? r.mention}</Badge>,
    },
    {
      key: 'decision',
      header: 'Décision',
      render: (r) => (
        <Badge tone={r.decision === 'admis' || r.decision === 'admis_exceptionnel' ? 'success' : r.decision === 'redouble' ? 'warning' : 'danger'}>
          {DECISION_LABELS[r.decision] ?? r.decision}
        </Badge>
      ),
    },
    {
      key: 'bulletin',
      header: '',
      align: 'right',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => navigate(`/resultats/eleve/${r.studentId}`)}>
          Bulletins
        </Button>
      ),
    },
  ];

  const gradCols: Column<YearResult>[] = [
    { key: 'nom', header: 'Élève', render: (r) => r.studentNom },
    { key: 'moyenne', header: 'Moyenne annuelle', align: 'right', render: (r) => r.moyenneAnnuelle.toFixed(2) },
    {
      key: 'mention',
      header: 'Mention',
      render: (r) => (r.diplomaMention ? <Badge tone="success">{MENTION_LABEL[r.diplomaMention]}</Badge> : '—'),
    },
  ];

  const expCols: Column<Student>[] = [
    { key: 'nom', header: 'Élève', render: (s) => `${s.prenom} ${s.nom}` },
    { key: 'classe', header: 'Classe', render: (s) => s.classe },
  ];

  const niveauCols: Column<NiveauReussite>[] = [
    { key: 'niveau', header: 'Niveau', render: (n) => <strong>{n.niveau}</strong> },
    { key: 'effectif', header: 'Effectif', align: 'right', render: (n) => n.effectif },
    { key: 'taux', header: 'Taux de réussite', align: 'right', render: (n) => pct(n.taux) },
  ];

  const selectedClassName = useMemo(
    () => (classesQuery.data ?? []).find((c) => c.id === selectedClassId)?.name ?? '',
    [classesQuery.data, selectedClassId],
  );

  return (
    <div>
      <PageHeader
        title={year ? `Année scolaire ${year.label}` : 'Année scolaire'}
        subtitle={year ? `${year.dateDebut} → ${year.dateFin} · Clôturée` : ''}
        action={<Button variant="ghost" onClick={() => navigate('/annee-scolaire')}>← Retour</Button>}
      />

      <Segmented<Tab>
        options={[
          { value: 'academique', label: 'Académique' },
          { value: 'rh', label: 'RH' },
          { value: 'finances', label: 'Finances' },
          { value: 'documents', label: 'Documents' },
          { value: 'diplomes', label: 'Diplômés & Renvoyés' },
        ]}
        value={tab}
        onChange={(v) => {
          setTab(v);
          setSelectedClassId(null);
          setSelectedStudentId(null);
        }}
      />

      <div style={{ marginTop: 20 }}>
        {/* ── ACADÉMIQUE ─────────────────────────────────────────── */}
        {tab === 'academique' ? (
          <>
            <StateView loading={bilanQuery.isLoading} error={bilanQuery.error}>
              {bilanQuery.data ? (
                <Card style={{ marginBottom: 16 }}>
                  <CardHeader title="Synthèse académique" />
                  <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap' }}>
                    <Stat label="Effectif" value={String(bilanQuery.data.effectif.valeurActuelle)} />
                    <Stat label="Taux de réussite" value={pct(bilanQuery.data.tauxReussite.valeurActuelle)} />
                    <Stat label="Moyenne générale" value={`${bilanQuery.data.moyenneGenerale.valeurActuelle}/20`} />
                    <Stat label="Mentions" value={String(bilanQuery.data.mentions)} />
                    <Stat label="Présence" value={pct(bilanQuery.data.tauxPresence.valeurActuelle)} />
                  </div>
                </Card>
              ) : null}
            </StateView>

            {bilanQuery.data?.reussiteParNiveau.length ? (
              <Card style={{ marginBottom: 16 }}>
                <CardHeader title="Réussite par niveau" />
                <Table columns={niveauCols} rows={bilanQuery.data.reussiteParNiveau} rowKey={(n) => n.niveau} />
              </Card>
            ) : null}

            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Classes" />
              <StateView loading={classesQuery.isLoading} error={classesQuery.error} empty={classesQuery.data?.length === 0}>
                <Table columns={classCols} rows={classesQuery.data ?? []} rowKey={(c) => c.id} />
              </StateView>
            </Card>

            {selectedClassId ? (
              <Card>
                <CardHeader
                  title={`Résultats — ${selectedClassName}`}
                  action={<Button variant="ghost" size="sm" onClick={() => setSelectedClassId(null)}>Fermer</Button>}
                />
                <StateView
                  loading={yearResultsQuery.isLoading}
                  error={yearResultsQuery.error}
                  empty={yearResultsQuery.data?.length === 0}
                  emptyLabel="Aucun résultat annuel pour cette classe."
                >
                  <Table columns={yearResultCols} rows={yearResultsQuery.data ?? []} rowKey={(r) => r.id} />
                </StateView>
              </Card>
            ) : null}
          </>
        ) : null}

        {/* ── RH ─────────────────────────────────────────────────── */}
        {tab === 'rh' ? (
          <>
            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Enseignants" />
              <StateView loading={teachersQuery.isLoading} error={teachersQuery.error} empty={teachersQuery.data?.length === 0}>
                <Table
                  columns={[
                    { key: 'nom', header: 'Nom', render: (t) => <strong>{t.prenom} {t.nom}</strong> },
                    { key: 'tel', header: 'Téléphone', render: (t) => t.tel ?? '—' },
                    { key: 'statut', header: 'Statut', render: (t) => <Badge tone={t.statut === 'actif' ? 'success' : 'neutral'}>{t.statut}</Badge> },
                    { key: 'matieres', header: 'Matières', render: (t) => t.subjects?.map((s: { nom: string }) => s.nom).join(', ') || '—' },
                  ] as Column<any>[]}
                  rows={teachersQuery.data ?? []}
                  rowKey={(t) => t.id}
                />
              </StateView>
            </Card>

            <Card>
              <CardHeader title="Congés & absences" />
              <StateView loading={leavesQuery.isLoading} error={leavesQuery.error} empty={leavesQuery.data?.length === 0} emptyLabel="Aucun congé enregistré.">
                <Table
                  columns={[
                    { key: 'nom', header: 'Personnel', render: (l) => l.staffName ?? '—' },
                    { key: 'type', header: 'Type', render: (l) => l.type },
                    { key: 'debut', header: 'Du', render: (l) => l.startDate },
                    { key: 'fin', header: 'Au', render: (l) => l.endDate },
                    { key: 'statut', header: 'Statut', render: (l) => <Badge tone={l.status === 'approuve' ? 'success' : l.status === 'refuse' ? 'danger' : 'warning'}>{l.status}</Badge> },
                  ] as Column<any>[]}
                  rows={leavesQuery.data ?? []}
                  rowKey={(l) => l.id}
                />
              </StateView>
            </Card>
          </>
        ) : null}

        {/* ── FINANCES ───────────────────────────────────────────── */}
        {tab === 'finances' ? (
          <StateView loading={recoveryQuery.isLoading} error={recoveryQuery.error}>
            {recoveryQuery.data ? (
              <>
                <Card style={{ marginBottom: 16 }}>
                  <CardHeader title="Recouvrement global" />
                  <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap' }}>
                    <Stat label="Attendu" value={fmtXOF(recoveryQuery.data.totalExpectedFcfa)} />
                    <Stat label="Encaissé" value={fmtXOF(recoveryQuery.data.totalCollectedFcfa)} />
                    <Stat label="Reste à recouvrer" value={fmtXOF(recoveryQuery.data.totalRemainingFcfa)} />
                    <Stat label="Taux de recouvrement" value={pct(recoveryQuery.data.collectionRate)} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, padding: '0 24px 16px', flexWrap: 'wrap' }}>
                    <Badge tone="success">{recoveryQuery.data.paidStudents} soldés</Badge>
                    <Badge tone="warning">{recoveryQuery.data.overdueStudents} en retard</Badge>
                    <Badge tone="neutral">{recoveryQuery.data.pendingStudents} en attente</Badge>
                  </div>
                </Card>

                <Card>
                  <CardHeader title="Encaissements par canal" />
                  {(() => {
                    const CHANNEL_LABEL: Record<string, string> = {
                      WAVE: 'Wave', ORANGE_MONEY: 'Orange Money', CASH: 'Espèces',
                      CHEQUE: 'Chèque', VIREMENT_BANCAIRE: 'Virement bancaire', BANK_CARD: 'Carte bancaire',
                    };
                    const rows = Object.entries(recoveryQuery.data!.byChannel)
                      .sort((a, b) => b[1] - a[1])
                      .map(([canal, montant]) => ({ canal, montant }));
                    return (
                      <StateView empty={rows.length === 0}>
                        <Table
                          columns={[
                            { key: 'canal', header: 'Canal', render: (r) => CHANNEL_LABEL[r.canal] ?? r.canal },
                            { key: 'montant', header: 'Encaissé', align: 'right', render: (r) => fmtXOF(r.montant) },
                          ] as Column<{ canal: string; montant: number }>[]}
                          rows={rows}
                          rowKey={(r) => r.canal}
                        />
                      </StateView>
                    );
                  })()}
                </Card>
              </>
            ) : null}
          </StateView>
        ) : null}

        {/* ── DOCUMENTS ──────────────────────────────────────────── */}
        {tab === 'documents' ? (
          <Card>
            <CardHeader title="Documents signés & cachetés" />
            <StateView
              loading={signedDocsQuery.isLoading}
              error={signedDocsQuery.error}
              empty={signedDocsQuery.data?.length === 0}
              emptyLabel="Aucun document signé pour cette année."
            >
              <Table
                columns={[
                  { key: 'type', header: 'Type', render: (d) => d.type ?? 'Document' },
                  { key: 'cible', header: 'Élève', render: (d) => d.cible },
                  { key: 'action', header: 'Action', render: (d) => <Badge tone="neutral">{d.action === 'CACHET' ? 'Cacheté' : 'Signé'}</Badge> },
                  { key: 'date', header: 'Date', render: (d) => d.signedAt ?? '—' },
                ] as Column<any>[]}
                rows={signedDocsQuery.data ?? []}
                rowKey={(d) => d.id}
              />
            </StateView>
          </Card>
        ) : null}

        {/* ── DIPLÔMÉS & RENVOYÉS ────────────────────────────────── */}
        {tab === 'diplomes' ? (
          <>
            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Diplômés" />
              <StateView
                loading={graduatesQuery.isLoading}
                error={graduatesQuery.error}
                empty={graduatesQuery.data?.length === 0}
                emptyLabel="Aucun diplômé enregistré pour cette année."
              >
                <Table columns={gradCols} rows={graduatesQuery.data ?? []} rowKey={(r) => r.id} />
              </StateView>
            </Card>

            <Card>
              <CardHeader title="Renvoyés" />
              <StateView
                loading={expelledQuery.isLoading}
                error={expelledQuery.error}
                empty={expelledQuery.data?.length === 0}
                emptyLabel="Aucun élève renvoyé."
              >
                <Table columns={expCols} rows={expelledQuery.data ?? []} rowKey={(s) => s.id} />
              </StateView>
            </Card>
          </>
        ) : null}
      </div>
    </div>
  );
}
