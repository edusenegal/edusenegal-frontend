import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Field, Meter, Sheet, StatTile, StateView, Table, Textarea, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import { toast } from '@/services/toast';
import { fmtPct, fmtXOF, isoToFR, todayISO } from '@/utils/format';
import type { Student } from '@/types/domain';

interface StudentRow {
  student: Student;
  rate: number;
}

function statusOf(rate: number): { label: string; tone: 'success' | 'warning' | 'danger' } {
  if (rate >= 100) return { label: 'Soldé', tone: 'success' };
  if (rate >= 50) return { label: 'Partiel', tone: 'warning' };
  return { label: 'En retard', tone: 'danger' };
}

/**
 * Recouvrement d'une classe — situation financière élève par élève.
 *
 * Atteint en cliquant une classe depuis la page Recouvrement. Pour chaque
 * élève : taux de paiement, statut, accès à sa fiche (reçus et détail des
 * paiements), et relance par note de service ciblée.
 */
export default function RecouvrementClassePage() {
  const { classId = '' } = useParams();
  const { classes, students, paymentConfig, notices } = useServices();
  const navigate = useNavigate();

  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classes.list() });
  const className = classesQuery.data?.find((c) => c.id === classId)?.name ?? 'Classe';

  const query = useQuery({
    queryKey: ['recouvrement-classe', classId],
    enabled: !!classId,
    queryFn: async () => {
      const roster = await students.list(classId);
      const ids = roster.map((s) => s.id);
      const [rates, stats] = await Promise.all([
        ids.length ? paymentConfig.getPaymentRatesForStudents(ids, classId) : Promise.resolve<Record<string, number>>({}),
        ids.length ? paymentConfig.getClassStats(ids, classId) : Promise.resolve(null),
      ]);
      const rows: StudentRow[] = roster
        .map((student) => ({ student, rate: rates[student.id] ?? 0 }))
        .sort((a, b) => a.rate - b.rate);
      return { rows, stats };
    },
  });

  const [relanceFor, setRelanceFor] = useState<Student | null>(null);
  const [corps, setCorps] = useState('');

  const relance = useMutation({
    mutationFn: () =>
      notices.create({
        titre: 'Rappel de paiement de la scolarité',
        corps: corps.trim(),
        destType: 'eleve',
        destLabel: relanceFor ? `${relanceFor.prenom} ${relanceFor.nom}` : '',
        date: `${isoToFR(todayISO())}`,
      }),
    onSuccess: () => {
      toast.success('Rappel envoyé au parent.');
      setRelanceFor(null);
    },
    onError: (e: unknown) => toast.error(e instanceof AppError ? e.message : "Impossible d'envoyer le rappel."),
  });

  function openRelance(student: Student) {
    setRelanceFor(student);
    setCorps(
      `Cher parent, la scolarité de ${student.prenom} ${student.nom} (${className}) présente un reste à régler. ` +
        `Merci de bien vouloir régulariser la situation dans les meilleurs délais. L'administration reste à votre disposition.`,
    );
  }

  const data = query.data;
  const stats = data?.stats ?? null;
  const nonSoldes = (data?.rows ?? []).filter((r) => r.rate < 100).length;

  const columns: Column<StudentRow>[] = [
    { key: 'eleve', header: 'Élève', render: (r) => `${r.student.prenom} ${r.student.nom}` },
    {
      key: 'taux',
      header: 'Taux de paiement',
      render: (r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 150 }}>
          <Meter value={r.rate} tone={statusOf(r.rate).tone} />
          <span style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{fmtPct(r.rate)}%</span>
        </div>
      ),
    },
    { key: 'statut', header: 'Statut', render: (r) => <Badge tone={statusOf(r.rate).tone}>{statusOf(r.rate).label}</Badge> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" onClick={() => navigate(`/eleves/${r.student.id}`)}>
            Fiche &amp; reçus
          </Button>
          {r.rate < 100 ? (
            <Button variant="ghost" size="sm" onClick={() => openRelance(r.student)}>
              Relancer
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={`Recouvrement — ${className}`}
        subtitle="Situation financière élève par élève. Ouvrez une fiche pour les reçus et le détail des paiements."
        action={
          <Button variant="secondary" onClick={() => navigate('/recouvrement')}>
            ← Toutes les classes
          </Button>
        }
      />

      {stats ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 16 }}>
          <StatTile label="Dû (net bourse)" value={fmtXOF(stats.totalExpectedFcfa)} />
          <StatTile label="Encaissé" value={fmtXOF(stats.totalCollectedFcfa)} tone="success" />
          <StatTile label="Reste à recouvrer" value={fmtXOF(stats.totalRemainingFcfa)} tone="danger" />
          <StatTile label="Taux de recouvrement" value={`${fmtPct(stats.collectionRate)}%`} />
          <StatTile label="Élèves non soldés" value={String(nonSoldes)} tone="warning" />
        </div>
      ) : null}

      <Card padded={false}>
        <CardHeader title="Élèves" />
        <StateView
          loading={query.isLoading}
          error={query.error}
          onRetry={() => query.refetch()}
          empty={(data?.rows ?? []).length === 0}
          emptyLabel="Aucun élève dans cette classe."
        >
          <Table columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.student.id} />
        </StateView>
      </Card>

      <Sheet title="Relancer le parent" open={relanceFor != null} onClose={() => setRelanceFor(null)} width="md">
        {relanceFor ? (
          <div className="flex-col gap-12">
            <p className="text-body text-muted">
              Une note de service de rappel sera adressée au parent de <strong>{relanceFor.prenom} {relanceFor.nom}</strong>.
            </p>
            <Field label="Message">
              <Textarea rows={5} value={corps} onChange={(e) => setCorps(e.target.value)} />
            </Field>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => setRelanceFor(null)}>
                Annuler
              </Button>
              <Button variant="primary" loading={relance.isPending} disabled={!corps.trim()} onClick={() => relance.mutate()}>
                Envoyer le rappel
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
