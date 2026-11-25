import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button, DateInput, Field, Input, Select, Sheet, Textarea } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { useZodForm } from '@/hooks/useZodForm';
import { isoToFR, todayISO } from '@/utils/format';
import type { ClassEvent, EventType } from '@/types/domain';

const EVENT_TYPES: EventType[] = ['Devoir', 'Examen', 'Composition', 'Conseil de classe'];

interface PlanEventSheetProps {
  classId: string;
  open: boolean;
  onClose(): void;
}

const eventSchema = z.object({
  type: z.enum(['Devoir', 'Examen', 'Composition', 'Conseil de classe']),
  titre: z.string().min(1, 'Le titre est obligatoire'),
  subjectId: z.string(),
  teacherId: z.string().min(1, 'Choisissez le professeur responsable.'),
  semestre: z.coerce.number().min(1).max(2),
  date: z.string().min(1, 'La date est obligatoire'),
  heureDebut: z.string(),
  heureFin: z.string(),
  salle: z.string(),
  notes: z.string(),
});

type EventForm = z.infer<typeof eventSchema>;

/** « Planifier » un devoir/examen/composition/conseil de classe pour une classe. */
export function PlanEventSheet({ classId, open, onClose }: PlanEventSheetProps) {
  const { classes, teachers, subjects, rooms } = useServices();
  const queryClient = useQueryClient();

  const teacherList = useQuery({ queryKey: ['teachers'], queryFn: () => teachers.list(), enabled: open });
  const subjectList = useQuery({ queryKey: ['subjects'], queryFn: () => subjects.list(), enabled: open });
  const classQuery = useQuery({ queryKey: ['class', classId], queryFn: () => classes.get(classId), enabled: open });
  const roomList = useQuery({ queryKey: ['rooms'], queryFn: () => rooms.list(), enabled: open });

  const classSubjects = (subjectList.data ?? []).filter((s) =>
    s.coefficients.some((co) => co.classeId === classId && co.enseignee),
  );
  const classTeachers = (teacherList.data ?? []).filter((t) => t.classes.includes(classQuery.data?.name ?? ''));

  const { register, handleSubmit, reset, watch, setValue, setError: setFormError, formState: { errors } } = useZodForm(
    eventSchema,
    {
      defaultValues: {
        type: 'Devoir' as const,
        titre: '',
        subjectId: '',
        teacherId: '',
        semestre: 1,
        date: todayISO(),
        heureDebut: '08:00',
        heureFin: '09:00',
        salle: '',
        notes: '',
      },
    },
  );

  const watchType = watch('type');
  const watchDate = watch('date');
  const watchHeureDebut = watch('heureDebut');
  const watchHeureFin = watch('heureFin');
  const watchSalle = watch('salle');

  const availabilityQuery = useQuery({
    queryKey: ['room-availability', watchDate, watchHeureDebut, watchHeureFin],
    queryFn: () => rooms.checkAvailability({ date: watchDate, heureDebut: watchHeureDebut, heureFin: watchHeureFin }),
    enabled: open && !!watchDate && watchHeureFin > watchHeureDebut,
  });
  const availabilityByName = new Map((availabilityQuery.data ?? []).map((a) => [a.salleNom.toLowerCase(), a]));

  useEffect(() => {
    if (!open || watchSalle || !classQuery.data?.defaultRoomId || !roomList.data) return;
    const defaultRoom = roomList.data.find((r) => r.id === classQuery.data?.defaultRoomId);
    if (defaultRoom) setValue('salle', defaultRoom.nom);
  }, [open, classQuery.data?.defaultRoomId, roomList.data, watchSalle, setValue]);

  const mutation = useMutation({
    mutationFn: (input: Omit<ClassEvent, 'id' | 'matiere' | 'professeur'>) => classes.planEvent(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['class-events', classId] });
      reset();
      onClose();
    },
    onError: (e: unknown) => setFormError('root', { message: e instanceof Error ? e.message : 'Erreur inattendue.' }),
  });

  function onSubmit(data: EventForm) {
    if (data.type !== 'Conseil de classe' && !data.subjectId) {
      setFormError('subjectId', { message: 'Choisissez une matière.' });
      return;
    }
    if (data.heureFin <= data.heureDebut) {
      setFormError('heureFin', { message: "L'heure de fin doit être après l'heure de début." });
      return;
    }
    mutation.mutate({
      classeId: classId,
      type: data.type,
      titre: data.titre.trim(),
      subjectId: data.type === 'Conseil de classe' ? null : data.subjectId,
      teacherId: data.teacherId,
      semestre: data.semestre as 1 | 2,
      date: isoToFR(data.date),
      heureDebut: data.heureDebut,
      heureFin: data.heureFin,
      salle: data.salle.trim() || null,
      notes: data.notes.trim(),
    });
  }

  return (
    <Sheet
      title="Planifier une échéance"
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button id="ce-save" variant="primary" onClick={handleSubmit(onSubmit)} loading={mutation.isPending}>
            Planifier
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)}>
        <Field label="Type">
          <Select {...register('type')}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Intitulé" required error={errors.titre?.message}>
          <Input id="ce-titre" {...register('titre')} placeholder="Ex. Devoir n°2" aria-invalid={!!errors.titre} />
        </Field>
        {watchType !== 'Conseil de classe' ? (
          <Field label="Matière" required hint="Liste des matières enseignées dans cette classe." error={errors.subjectId?.message}>
            <Select {...register('subjectId')} aria-invalid={!!errors.subjectId}>
              <option value="">— Choisir une matière —</option>
              {classSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <Field label="Professeur responsable" required error={errors.teacherId?.message}>
          <Select {...register('teacherId')} aria-invalid={!!errors.teacherId}>
            <option value="">— Choisir un professeur —</option>
            {classTeachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Semestre">
          <Select {...register('semestre')}>
            <option value={1}>Semestre 1</option>
            <option value={2}>Semestre 2</option>
          </Select>
        </Field>
        <Field label="Date" required error={errors.date?.message}>
          <DateInput id="ce-date" {...register('date')} aria-invalid={!!errors.date} />
        </Field>
        <div style={{ display: 'flex', gap: 10 }}>
          <Field label="Heure de début" required>
            <Input type="time" {...register('heureDebut')} />
          </Field>
          <Field label="Heure de fin" required error={errors.heureFin?.message}>
            <Input type="time" {...register('heureFin')} aria-invalid={!!errors.heureFin} />
          </Field>
        </div>
        <Field
          label="Salle (optionnel)"
          hint={watchSalle && availabilityByName.get(watchSalle.toLowerCase())?.disponible === false ? 'Cette salle est déjà occupée à ce créneau.' : undefined}
        >
          <Select {...register('salle')}>
            <option value="">— Aucune —</option>
            {(roomList.data ?? []).map((r) => {
              const avail = availabilityByName.get(r.nom.toLowerCase());
              const unavailable = avail ? !avail.disponible : false;
              return (
                <option key={r.id} value={r.nom} disabled={unavailable}>
                  {r.nom}{unavailable ? ' — occupée' : ''}
                </option>
              );
            })}
          </Select>
        </Field>
        <Field label="Notes">
          <Textarea {...register('notes')} rows={2} />
        </Field>
        {errors.root ? <p style={{ color: 'var(--color-danger)', fontSize: 13 }}>{errors.root.message}</p> : null}
      </form>
    </Sheet>
  );
}
