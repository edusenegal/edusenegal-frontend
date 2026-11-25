import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button, Field, Input, Select, Sheet } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { useZodForm } from '@/hooks/useZodForm';
import { AppError } from '@/services/errors';
import type { ClassLevel } from '@/types/domain';

const LEVELS: ClassLevel[] = ['Seconde', 'Première', 'Terminale'];

const SERIES: string[] = ['S1', 'S2', 'S3', 'L1', 'L2', 'L’', 'G', 'G2', 'T1', 'T2'];

interface ClassFormSheetProps {
  open: boolean;
  onClose(): void;
}

const classSchema = z.object({
  level: z.enum(['Seconde', 'Première', 'Terminale']),
  series: z.string(),
  tag: z.string(),
  capacite: z.string().refine((v) => { const n = Number(v); return Number.isInteger(n) && n > 0; }, 'La capacité doit être un nombre entier positif.'),
  homeroomTeacherId: z.string(),
});

type ClassForm = z.infer<typeof classSchema>;

export function ClassFormSheet({ open, onClose }: ClassFormSheetProps) {
  const { classes, teachers } = useServices();
  const queryClient = useQueryClient();

  const teacherList = useQuery({ queryKey: ['teachers'], queryFn: () => teachers.list(), enabled: open });

  const { register, handleSubmit, reset, setError: setFormError, formState: { errors } } = useZodForm(
    classSchema,
    {
      defaultValues: {
        level: 'Seconde' as const,
        series: '',
        tag: '',
        capacite: '40',
        homeroomTeacherId: '',
      },
    },
  );

  const mutation = useMutation({
    mutationFn: (data: ClassForm) =>
      classes.create({
        level: data.level as ClassLevel,
        series: data.series || null,
        tag: data.tag.trim() || null,
        capacite: Number(data.capacite),
        homeroomTeacherId: data.homeroomTeacherId || null,
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      if (variables.homeroomTeacherId) queryClient.invalidateQueries({ queryKey: ['teachers'] });
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      setFormError('root', {
        message: err instanceof AppError ? err.message : 'Création impossible.',
      });
    },
  });

  function onSubmit(data: ClassForm) {
    mutation.mutate(data);
  }

  return (
    <Sheet
      title="Nouvelle classe"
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
          <Button variant="primary" onClick={handleSubmit(onSubmit)} loading={mutation.isPending}>
            Créer
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)}>
        <Field label="Niveau" required>
          <Select {...register('level')}>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Série" hint="Facultatif, à tous les niveaux.">
          <Select {...register('series')}>
            <option value="">— Aucune —</option>
            {SERIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Division" hint="Champ libre, comme côté backend. Laisser vide s'il n'y a qu'une seule classe à ce niveau/série. Ex. A, B.">
          <Input {...register('tag')} placeholder="Ex. A" />
        </Field>
        <Field label="Capacité" required error={errors.capacite?.message}>
          <Input type="number" min={1} {...register('capacite')} aria-invalid={!!errors.capacite} />
        </Field>
        <Field label="Professeur principal" hint="Facultatif ici — modifiable à tout moment depuis la fiche de la classe.">
          <Select {...register('homeroomTeacherId')}>
            <option value="">— À affecter plus tard —</option>
            {(teacherList.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </Select>
        </Field>
        {errors.root ? <p style={{ color: 'var(--color-danger)', fontSize: 13 }}>{errors.root.message}</p> : null}
      </form>
    </Sheet>
  );
}
