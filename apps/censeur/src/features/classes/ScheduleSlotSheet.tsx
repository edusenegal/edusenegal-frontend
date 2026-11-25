import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button, Field, Input, Select, Sheet, useConfirm } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { useZodForm } from '@/hooks/useZodForm';
import type { ScheduleSlot, Subject, Teacher } from '@/types/domain';

const DAYS: ScheduleSlot['jour'][] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

interface ScheduleSlotSheetProps {
  classId: string;
  classSubjects: Subject[];
  classTeachers: Teacher[];
  open: boolean;
  onClose(): void;
  editing: ScheduleSlot | null;
}

const slotSchema = z.object({
  jour: z.enum(['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']),
  heureDebut: z.string(),
  heureFin: z.string(),
  subjectId: z.string().min(1, 'Choisissez une matière.'),
  enseignantId: z.string().min(1, 'Choisissez un professeur.'),
  salle: z.string(),
});

type SlotForm = z.infer<typeof slotSchema>;

export function ScheduleSlotSheet({ classId, classSubjects, classTeachers, open, onClose, editing }: ScheduleSlotSheetProps) {
  const { classes, rooms } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const classQuery = useQuery({ queryKey: ['class', classId], queryFn: () => classes.get(classId) });
  const roomList = useQuery({ queryKey: ['rooms'], queryFn: () => rooms.list() });

  const { register, handleSubmit, reset, watch, setValue, setError: setFormError, formState: { errors } } = useZodForm(
    slotSchema,
    {
      defaultValues: {
        jour: 'Lundi' as const,
        heureDebut: '08:00',
        heureFin: '09:00',
        subjectId: '',
        enseignantId: '',
        salle: '',
      },
    },
  );

  const watchJour = watch('jour');
  const watchHeureDebut = watch('heureDebut');
  const watchHeureFin = watch('heureFin');
  const watchSalle = watch('salle');

  const availabilityQuery = useQuery({
    queryKey: ['room-availability', watchJour, watchHeureDebut, watchHeureFin],
    queryFn: () => rooms.checkAvailability({ jour: watchJour, heureDebut: watchHeureDebut, heureFin: watchHeureFin }),
    enabled: open && watchHeureFin > watchHeureDebut,
  });
  const availabilityByName = new Map((availabilityQuery.data ?? []).map((a) => [a.salleNom.toLowerCase(), a]));

  useEffect(() => {
    if (!open) return;
    if (editing) {
      reset({
        jour: editing.jour,
        heureDebut: editing.heureDebut,
        heureFin: editing.heureFin,
        subjectId: editing.subjectId ?? '',
        enseignantId: editing.enseignantId ?? '',
        salle: editing.salle ?? '',
      });
    } else {
      const defaultSalle = classQuery.data?.defaultRoomId
        ? roomList.data?.find((r) => r.id === classQuery.data?.defaultRoomId)?.nom ?? ''
        : '';
      reset({ jour: 'Lundi', heureDebut: '08:00', heureFin: '09:00', subjectId: '', enseignantId: '', salle: defaultSalle });
    }
  }, [open, editing, classQuery.data?.defaultRoomId, roomList.data, reset]);

  function invalidateAndClose() {
    queryClient.invalidateQueries({ queryKey: ['class-schedule', classId] });
    onClose();
  }

  const saveMutation = useMutation({
    mutationFn: (slot: ScheduleSlot) =>
      editing
        ? classes.updateScheduleSlot(classId, { jour: editing.jour, heureDebut: editing.heureDebut }, slot)
        : classes.addScheduleSlot(classId, slot),
    onSuccess: invalidateAndClose,
    onError: (e: unknown) => setFormError('root', { message: e instanceof Error ? e.message : 'Erreur inattendue.' }),
  });

  const removeMutation = useMutation({
    mutationFn: () => classes.removeScheduleSlot(classId, { jour: editing!.jour, heureDebut: editing!.heureDebut }),
    onSuccess: invalidateAndClose,
    onError: (e: unknown) => setFormError('root', { message: e instanceof Error ? e.message : 'Erreur inattendue.' }),
  });

  function onSave(data: SlotForm) {
    if (data.heureFin <= data.heureDebut) {
      setFormError('heureFin', { message: "L'heure de fin doit être après l'heure de début." });
      return;
    }
    const subject = classSubjects.find((s) => s.id === data.subjectId);
    const teacher = classTeachers.find((t) => t.id === data.enseignantId);
    saveMutation.mutate({
      jour: data.jour,
      heureDebut: data.heureDebut,
      heureFin: data.heureFin,
      subjectId: data.subjectId,
      matiere: subject?.nom ?? null,
      enseignantId: data.enseignantId,
      professeur: teacher?.nom ?? null,
      salle: data.salle.trim() || null,
      kind: 'cours',
    });
  }

  return (
    <Sheet
      title={editing ? 'Modifier le créneau' : 'Ajouter un créneau'}
      open={open}
      onClose={onClose}
      footer={
        <>
          {editing ? (
            <Button
              variant="ghost"
              loading={removeMutation.isPending}
              onClick={() => {
                void confirm({ title: 'Retirer le créneau', message: 'Retirer ce créneau de l\'emploi du temps ?', danger: true }).then((ok) => { if (ok) removeMutation.mutate(); });
              }}
              style={{ marginRight: 'auto', color: 'var(--color-danger)' }}
            >
              Supprimer
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" loading={saveMutation.isPending} onClick={handleSubmit(onSave)}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSave)}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Field label="Jour">
            <Select {...register('jour')}>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Début">
            <Input type="time" {...register('heureDebut')} />
          </Field>
          <Field label="Fin" error={errors.heureFin?.message}>
            <Input type="time" {...register('heureFin')} aria-invalid={!!errors.heureFin} />
          </Field>
        </div>
        <Field label="Matière" error={errors.subjectId?.message}>
          <Select {...register('subjectId')} aria-invalid={!!errors.subjectId}>
            <option value="">—</option>
            {classSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Professeur" error={errors.enseignantId?.message}>
          <Select {...register('enseignantId')} aria-invalid={!!errors.enseignantId}>
            <option value="">—</option>
            {classTeachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Salle"
          hint={watchSalle && availabilityByName.get(watchSalle.toLowerCase())?.disponible === false ? 'Occupée à ce créneau.' : undefined}
        >
          <Select {...register('salle')}>
            <option value="">—</option>
            {(roomList.data ?? []).map((r) => {
              const avail = availabilityByName.get(r.nom.toLowerCase());
              const unavailable = avail ? !avail.disponible : false;
              return (
                <option key={r.id} value={r.nom} disabled={unavailable}>
                  {r.nom}
                  {unavailable ? ' — occupée' : ''}
                </option>
              );
            })}
          </Select>
        </Field>
        {errors.root ? <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: 6 }}>{errors.root.message}</p> : null}
      </form>
    </Sheet>
  );
}
