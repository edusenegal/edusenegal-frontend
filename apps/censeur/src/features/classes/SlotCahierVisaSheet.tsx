import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Field, Sheet, StateView, Textarea, type BadgeTone } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { ScheduleSlot } from '@/types/domain';
import type { CahierEntry } from '@/types/cahier';

const VISA_LABEL: Record<CahierEntry['visaStatus'], string> = {
  EN_ATTENTE: 'À viser',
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

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface Props {
  open: boolean;
  onClose(): void;
  classId: string;
  slot: ScheduleSlot | null;
  slotDate: Date | null;
  canEditSlot: boolean;
  onEditSlot(): void;
}

/**
 * Cahier de texte d'une séance + visa — ouvert en cliquant un créneau de
 * l'emploi du temps (fiche classe). La séance est identifiée par sa date
 * (semaine affichée + jour du créneau) et la matière du créneau.
 */
export function SlotCahierVisaSheet({ open, onClose, classId, slot, slotDate, canEditSlot, onEditSlot }: Props) {
  const { cahier } = useServices();
  const queryClient = useQueryClient();
  const [observation, setObservation] = useState('');
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const iso = slotDate ? toISODate(slotDate) : '';

  const q = useQuery({
    queryKey: ['cahier', classId],
    queryFn: () => cahier.listByClass(classId),
    enabled: open && classId !== '',
  });

  const entry = (q.data ?? []).find(
    (e) => e.date === iso && (slot?.subjectId == null || e.subjectId === slot.subjectId),
  );

  // Pré-remplit l'observation existante quand l'entrée résolue change.
  const entryKey = entry?.id ?? null;
  if (open && entryKey !== loadedId) {
    setLoadedId(entryKey);
    setObservation(entry?.visaObservation ?? '');
    setError(null);
  }

  const visaMutation = useMutation({
    mutationFn: ({ status }: { status: 'VISE' | 'OBSERVATION' }) =>
      cahier.visa(entry!.id, status, status === 'OBSERVATION' ? observation : undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cahier', classId] });
      toast.success('Visa enregistré.');
      onClose();
    },
    onError: () => setError('Action impossible.'),
  });

  function requestCorrection() {
    if (!observation.trim()) {
      setError('Précisez l’observation à transmettre à l’enseignant.');
      return;
    }
    visaMutation.mutate({ status: 'OBSERVATION' });
  }

  const title = slot ? `${slot.matiere ?? 'Créneau'} — ${slot.heureDebut}–${slot.heureFin}` : 'Séance';

  return (
    <Sheet title={title} open={open} onClose={onClose} width="lg">
      {slot ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="text-body text-muted" style={{ fontSize: 13 }}>
            {slot.jour}
            {slotDate ? ` ${slotDate.getDate()}/${pad(slotDate.getMonth() + 1)}` : ''}
            {slot.professeur ? ` · ${slot.professeur}` : ''}
            {slot.salle ? ` · Salle ${slot.salle}` : ''}
          </div>

          {canEditSlot ? (
            <div>
              <Button variant="ghost" size="sm" onClick={onEditSlot}>Modifier le créneau</Button>
            </div>
          ) : null}

          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
            <StateView loading={q.isLoading} error={q.error} empty={false}>
              {!entry ? (
                <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>
                  Séance non encore renseignée par l’enseignant pour cette date.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <strong style={{ fontSize: 14 }}>{entry.titre}</strong>
                    <Badge tone={VISA_TONE[entry.visaStatus]}>{VISA_LABEL[entry.visaStatus]}</Badge>
                  </div>

                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>Contenu</div>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13 }}>{entry.contenu}</p>
                  </div>

                  {entry.devoirs.length > 0 ? (
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>Devoirs</div>
                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                        {entry.devoirs.map((d, i) => (
                          <li key={i}>
                            {d.enonce}
                            {d.type ? ` — ${DEVOIR_LABEL[d.type] ?? d.type}` : ''}
                            {d.dateRemise ? ` (à rendre le ${d.dateRemise})` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {entry.locked ? (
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
                        <Button variant="primary" loading={visaMutation.isPending} onClick={() => visaMutation.mutate({ status: 'VISE' })}>
                          Viser (verrouiller)
                        </Button>
                        <Button variant="secondary" loading={visaMutation.isPending} onClick={requestCorrection}>
                          Renvoyer pour correction
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </StateView>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
