import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  DateInput,
  Field,
  Input,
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
import type { CahierEntry, DevoirType, UpsertCahierEntryInput } from '@/types/cahier';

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
const DEVOIR_LABEL: Record<DevoirType, string> = {
  EXERCICE: 'Exercice',
  DEVOIR_MAISON: 'Devoir maison',
  LECTURE: 'Lecture',
  PROJET: 'Projet',
  AUTRE: 'Autre',
};

interface DraftDevoir {
  enonce: string;
  dateRemise: string;
  type: DevoirType;
}

interface Draft {
  id?: string;
  date: string;
  period: string;
  subjectId: string;
  titre: string;
  contenu: string;
  devoirs: DraftDevoir[];
  locked: boolean;
  visaStatus: CahierEntry['visaStatus'];
  visaObservation: string | null;
}

function emptyDraft(subjectId: string): Draft {
  return {
    date: '',
    period: '',
    subjectId,
    titre: '',
    contenu: '',
    devoirs: [],
    locked: false,
    visaStatus: 'EN_ATTENTE',
    visaObservation: null,
  };
}

function toDraft(e: CahierEntry): Draft {
  return {
    id: e.id,
    date: e.date,
    period: e.period ?? '',
    subjectId: e.subjectId,
    titre: e.titre,
    contenu: e.contenu,
    devoirs: e.devoirs.map((d) => ({
      enonce: d.enonce,
      dateRemise: d.dateRemise ?? '',
      type: d.type ?? 'EXERCICE',
    })),
    locked: e.locked,
    visaStatus: e.visaStatus,
    visaObservation: e.visaObservation,
  };
}

export default function CahierDeTextePage() {
  const { cahier, myClasses, subjects } = useServices();
  const queryClient = useQueryClient();

  const classesQuery = useQuery({ queryKey: ['my-classes'], queryFn: () => myClasses.list() });
  const subjectsQuery = useQuery({ queryKey: ['my-subjects'], queryFn: () => subjects.listMine() });

  const [classId, setClassId] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['cahier', classId, subjectFilter],
    queryFn: () => cahier.listByClass(classId, subjectFilter || undefined),
    enabled: classId !== '',
  });

  const subjectName = useMemo(() => {
    const map = new Map((subjectsQuery.data ?? []).map((s) => [s.id, s.nom]));
    return (id: string) => map.get(id) ?? id;
  }, [subjectsQuery.data]);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['cahier', classId] });
  }

  const saveMutation = useMutation({
    mutationFn: (input: UpsertCahierEntryInput) => cahier.upsert(input),
    onSuccess: () => {
      invalidate();
      setDraft(null);
      setFormError(null);
      toast.success('Séance enregistrée.');
    },
    onError: () => setFormError('Enregistrement impossible. Vérifiez les champs requis.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => cahier.remove(id),
    onSuccess: () => {
      invalidate();
      setDraft(null);
      toast.success('Séance supprimée.');
    },
    onError: () => toast.error('Suppression impossible.'),
  });

  function openNew() {
    setFormError(null);
    setDraft(emptyDraft(subjectFilter || (subjectsQuery.data?.[0]?.id ?? '')));
  }

  function submit() {
    if (!draft || draft.locked) return;
    setFormError(null);
    if (!draft.date || !draft.subjectId || !draft.titre.trim() || !draft.contenu.trim()) {
      setFormError('Date, matière, titre et contenu sont obligatoires.');
      return;
    }
    saveMutation.mutate({
      id: draft.id,
      classId,
      subjectId: draft.subjectId,
      date: draft.date,
      period: draft.period || null,
      titre: draft.titre.trim(),
      contenu: draft.contenu.trim(),
      devoirs: draft.devoirs
        .filter((d) => d.enonce.trim())
        .map((d) => ({ enonce: d.enonce.trim(), dateRemise: d.dateRemise || null, type: d.type })),
    });
  }

  function patchDevoir(i: number, patch: Partial<DraftDevoir>) {
    setDraft((d) =>
      d ? { ...d, devoirs: d.devoirs.map((dv, idx) => (idx === i ? { ...dv, ...patch } : dv)) } : d,
    );
  }

  const columns: Column<CahierEntry>[] = [
    { key: 'date', header: 'Date', render: (e) => `${e.date}${e.period ? ` · ${e.period}` : ''}` },
    { key: 'matiere', header: 'Matière', render: (e) => e.subjectName ?? subjectName(e.subjectId) },
    { key: 'titre', header: 'Leçon', render: (e) => e.titre },
    { key: 'devoirs', header: 'Devoirs', align: 'right', render: (e) => e.devoirs.length || '—' },
    {
      key: 'visa',
      header: 'Visa',
      render: (e) => <Badge tone={VISA_TONE[e.visaStatus]}>{VISA_LABEL[e.visaStatus]}</Badge>,
    },
  ];

  const ro = draft?.locked ?? false;

  return (
    <div>
      <PageHeader
        title="Cahier de texte"
        subtitle="Saisie des séances — contenu enseigné et devoirs donnés. Une séance visée par la direction est verrouillée."
        action={
          <Button variant="primary" disabled={classId === ''} onClick={openNew}>
            + Nouvelle séance
          </Button>
        }
      />

      <Card padded style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <Field label="Classe">
              <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">Choisir une classe…</option>
                {(classesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.nom}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <Field label="Matière (filtre)">
              <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
                <option value="">Toutes mes matières</option>
                {(subjectsQuery.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.nom}</option>
                ))}
              </Select>
            </Field>
          </div>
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
          <Table
            columns={columns}
            rows={list.data ?? []}
            rowKey={(e) => e.id}
            onRowClick={(e) => {
              setFormError(null);
              setDraft(toDraft(e));
            }}
          />
        </StateView>
      </Card>

      <Sheet
        title={draft?.id ? 'Séance du cahier de texte' : 'Nouvelle séance'}
        open={draft != null}
        onClose={() => setDraft(null)}
        width="lg"
        footer={
          draft ? (
            <>
              {draft.id && !ro ? (
                <Button
                  variant="ghost"
                  loading={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(draft.id as string)}
                >
                  Supprimer
                </Button>
              ) : null}
              <Button variant="secondary" onClick={() => setDraft(null)}>
                {ro ? 'Fermer' : 'Annuler'}
              </Button>
              {!ro ? (
                <Button variant="primary" loading={saveMutation.isPending} onClick={submit}>
                  Enregistrer
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      >
        {draft ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {ro ? (
              <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: 10, fontSize: 13 }}>
                <strong>Séance visée — lecture seule.</strong> La direction a visé cette séance ; elle ne peut plus être
                modifiée.
                {draft.visaObservation ? (
                  <p style={{ margin: '6px 0 0', color: 'var(--color-danger)' }}>Observation : {draft.visaObservation}</p>
                ) : null}
              </div>
            ) : draft.visaStatus === 'OBSERVATION' && draft.visaObservation ? (
              <div style={{ border: '1px solid var(--color-danger)', borderRadius: 10, padding: 10, fontSize: 13 }}>
                <strong>Observation de la direction :</strong> {draft.visaObservation} — corrigez puis réenregistrez.
              </div>
            ) : null}

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 150 }}>
                <Field label="Date" required>
                  <DateInput value={draft.date} disabled={ro} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
                </Field>
              </div>
              <div style={{ flex: 1, minWidth: 150 }}>
                <Field label="Créneau" hint="ex. 08:00-10:00">
                  <Input value={draft.period} disabled={ro} onChange={(e) => setDraft({ ...draft, period: e.target.value })} />
                </Field>
              </div>
            </div>
            <Field label="Matière" required>
              <Select value={draft.subjectId} disabled={ro} onChange={(e) => setDraft({ ...draft, subjectId: e.target.value })}>
                <option value="">Choisir…</option>
                {(subjectsQuery.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.nom}</option>
                ))}
              </Select>
            </Field>
            <Field label="Leçon / chapitre" required>
              <Input value={draft.titre} disabled={ro} onChange={(e) => setDraft({ ...draft, titre: e.target.value })} />
            </Field>
            <Field label="Contenu de la séance" required>
              <Textarea rows={5} value={draft.contenu} disabled={ro} onChange={(e) => setDraft({ ...draft, contenu: e.target.value })} />
            </Field>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Devoirs à faire</span>
                {!ro ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDraft({ ...draft, devoirs: [...draft.devoirs, { enonce: '', dateRemise: '', type: 'EXERCICE' }] })
                    }
                  >
                    + Ajouter
                  </Button>
                ) : null}
              </div>
              {draft.devoirs.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 12.5, margin: 0 }}>Aucun devoir pour cette séance.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {draft.devoirs.map((d, i) => (
                    <div
                      key={i}
                      style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}
                    >
                      <div style={{ flex: 2, minWidth: 160 }}>
                        <Field label="Énoncé">
                          <Input value={d.enonce} disabled={ro} onChange={(e) => patchDevoir(i, { enonce: e.target.value })} />
                        </Field>
                      </div>
                      <div style={{ width: 150 }}>
                        <Field label="À rendre le">
                          <DateInput value={d.dateRemise} disabled={ro} onChange={(e) => patchDevoir(i, { dateRemise: e.target.value })} />
                        </Field>
                      </div>
                      <div style={{ width: 150 }}>
                        <Field label="Type">
                          <Select value={d.type} disabled={ro} onChange={(e) => patchDevoir(i, { type: e.target.value as DevoirType })}>
                            {(Object.keys(DEVOIR_LABEL) as DevoirType[]).map((t) => (
                              <option key={t} value={t}>{DEVOIR_LABEL[t]}</option>
                            ))}
                          </Select>
                        </Field>
                      </div>
                      {!ro ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDraft({ ...draft, devoirs: draft.devoirs.filter((_, idx) => idx !== i) })}
                        >
                          Retirer
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {formError ? <p style={{ color: 'var(--color-danger)', fontSize: 13 }}>{formError}</p> : null}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
