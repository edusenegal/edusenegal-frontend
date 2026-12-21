import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  Field,
  Select,
  Sheet,
  StateView,
  Table,
  Textarea,
  type BadgeTone,
  type Column,
} from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { CahierEntry } from '@/types/cahier';

const VISA_LABEL: Record<CahierEntry['visaStatus'], string> = {
  EN_ATTENTE: 'En attente',
  VISE: 'Visé',
  OBSERVATION: 'Observation',
};
const VISA_TONE: Record<CahierEntry['visaStatus'], BadgeTone> = {
  EN_ATTENTE: 'warning',
  VISE: 'success',
  OBSERVATION: 'danger',
};
const DEVOIR_LABEL: Record<string, string> = {
  EXERCICE: 'Exercice',
  DEVOIR_MAISON: 'Devoir maison',
  LECTURE: 'Lecture',
  PROJET: 'Projet',
  AUTRE: 'Autre',
};

export default function CahierVisaPage() {
  const { cahier, classes } = useServices();
  const queryClient = useQueryClient();

  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classes.list() });
  const [classId, setClassId] = useState('');
  const [open, setOpen] = useState<CahierEntry | null>(null);
  const [observation, setObservation] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['cahier', classId],
    queryFn: () => cahier.listByClass(classId),
    enabled: classId !== '',
  });

  const visaMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'VISE' | 'OBSERVATION' }) =>
      cahier.visa(id, status, status === 'OBSERVATION' ? observation : undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cahier', classId] });
      setOpen(null);
      setObservation('');
      setError(null);
      toast.success('Visa enregistré.');
    },
    onError: () => setError('Action impossible.'),
  });

  function openEntry(e: CahierEntry) {
    setOpen(e);
    setObservation(e.visaObservation ?? '');
    setError(null);
  }

  function requestCorrection(id: string) {
    if (!observation.trim()) {
      setError('Précisez l’observation à transmettre à l’enseignant.');
      return;
    }
    visaMutation.mutate({ id, status: 'OBSERVATION' });
  }

  const columns: Column<CahierEntry>[] = [
    { key: 'date', header: 'Date', render: (e) => `${e.date}${e.period ? ` · ${e.period}` : ''}` },
    { key: 'matiere', header: 'Matière', render: (e) => e.subjectName ?? e.subjectId },
    { key: 'prof', header: 'Enseignant', render: (e) => e.teacherName ?? '—' },
    { key: 'titre', header: 'Leçon', render: (e) => e.titre },
    {
      key: 'visa',
      header: 'Visa',
      render: (e) => <Badge tone={VISA_TONE[e.visaStatus]}>{VISA_LABEL[e.visaStatus]}</Badge>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Cahier de texte"
        subtitle="Contrôle et visa des séances saisies par les enseignants. Viser une séance la verrouille."
      />

      <Card padded style={{ marginBottom: 12 }}>
        <div style={{ maxWidth: 360 }}>
          <Field label="Classe">
            <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">Choisir une classe…</option>
              {(classesQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card>
        <StateView
          loading={classId !== '' && list.isLoading}
          error={list.error}
          empty={classId === '' || (list.data ?? []).length === 0}
          emptyLabel={classId === '' ? 'Choisissez une classe.' : 'Aucune séance pour cette classe.'}
          onRetry={() => list.refetch()}
        >
          <Table columns={columns} rows={list.data ?? []} rowKey={(e) => e.id} onRowClick={openEntry} />
        </StateView>
      </Card>

      <Sheet title="Séance du cahier de texte" open={open != null} onClose={() => setOpen(null)} width="lg">
        {open ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 13 }}>
              <div><strong>{open.titre}</strong></div>
              <div className="text-muted">
                {open.date}{open.period ? ` · ${open.period}` : ''} · {open.subjectName ?? open.subjectId}
                {open.teacherName ? ` · ${open.teacherName}` : ''}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>Contenu</div>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13 }}>{open.contenu}</p>
            </div>

            {open.devoirs.length > 0 ? (
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>Devoirs</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {open.devoirs.map((d, i) => (
                    <li key={i}>
                      {d.enonce}
                      {d.type ? ` — ${DEVOIR_LABEL[d.type] ?? d.type}` : ''}
                      {d.dateRemise ? ` (à rendre le ${d.dateRemise})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {open.locked ? (
              <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: 10, fontSize: 13 }}>
                <Badge tone="success">Visé</Badge> — séance verrouillée.
              </div>
            ) : (
              <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Field label="Observation (pour un renvoi en correction)">
                  <Textarea rows={2} value={observation} onChange={(e) => setObservation(e.target.value)} />
                </Field>
                {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, margin: 0 }}>{error}</p> : null}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    variant="primary"
                    loading={visaMutation.isPending}
                    onClick={() => visaMutation.mutate({ id: open.id, status: 'VISE' })}
                  >
                    Viser (verrouiller)
                  </Button>
                  <Button
                    variant="secondary"
                    loading={visaMutation.isPending}
                    onClick={() => requestCorrection(open.id)}
                  >
                    Renvoyer pour correction
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
