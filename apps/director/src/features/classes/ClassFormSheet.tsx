import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button, Field, Input, Select, Sheet } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { useZodForm } from '@/hooks/useZodForm';
import { AppError } from '@/services/errors';
import type { ClassGroup, ClassLevel } from '@/types/domain';

const LEVELS: ClassLevel[] = ['Seconde', 'Première', 'Terminale'];

const SERIES: string[] = ['S1', 'S2', 'S3', 'L1', 'L2', 'L’', 'G', 'G2', 'T1', 'T2'];

interface ClassFormSheetProps {
  open: boolean;
  onClose(): void;
  /** Classe à modifier — `null`/absent pour une création. */
  editing?: ClassGroup | null;
}

const classSchema = z.object({
  level: z.enum(['Seconde', 'Première', 'Terminale']),
  series: z.string(),
  tag: z.string(),
  capacite: z
    .string()
    .refine((v) => {
      const n = Number(v);
      return Number.isInteger(n) && n > 0;
    }, 'L’effectif limite doit être un nombre entier positif.'),
  homeroomTeacherId: z.string(),
});

type ClassForm = z.infer<typeof classSchema>;

export function ClassFormSheet({ open, onClose, editing = null }: ClassFormSheetProps) {
  const { classes, teachers } = useServices();
  const queryClient = useQueryClient();
  const isEdit = !!editing;

  const teacherList = useQuery({ queryKey: ['teachers'], queryFn: () => teachers.list(), enabled: open && !isEdit });

  const { register, handleSubmit, reset, setError: setFormError, formState: { errors } } = useZodForm(classSchema, {
    defaultValues: {
      level: 'Seconde' as const,
      series: '',
      tag: '',
      capacite: '40',
      homeroomTeacherId: '',
    },
  });

  // Réhydrate le formulaire à chaque ouverture : valeurs de la classe en
  // édition, valeurs par défaut en création.
  useEffect(() => {
    if (!open) return;
    reset(
      editing
        ? {
            level: editing.level,
            series: editing.series ?? '',
            tag: editing.tag ?? '',
            capacite: String(editing.capacite),
            homeroomTeacherId: editing.homeroomTeacherId ?? '',
          }
        : { level: 'Seconde' as const, series: '', tag: '', capacite: '40', homeroomTeacherId: '' },
    );
  }, [open, editing, reset]);

  const mutation = useMutation({
    mutationFn: (data: ClassForm) =>
      isEdit
        ? classes.update(editing!.id, { tag: data.tag.trim() || null, capacite: Number(data.capacite) })
        : classes.create({
            level: data.level as ClassLevel,
            series: data.series || null,
            tag: data.tag.trim() || null,
            capacite: Number(data.capacite),
            homeroomTeacherId: data.homeroomTeacherId || null,
          }),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      if (isEdit) queryClient.invalidateQueries({ queryKey: ['class', editing!.id] });
      if (!isEdit && variables.homeroomTeacherId) queryClient.invalidateQueries({ queryKey: ['teachers'] });
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      setFormError('root', {
        message: err instanceof AppError ? err.message : isEdit ? 'Modification impossible.' : 'Création impossible.',
      });
    },
  });

  function onSubmit(data: ClassForm) {
    // En édition, l'effectif limite ne peut pas descendre sous le nombre
    // d'élèves déjà inscrits (règle reprise du backend).
    const cap = Number(data.capacite);
    if (isEdit && editing && cap < editing.effectif) {
      setFormError('capacite', {
        message: `L’effectif limite (${cap}) ne peut pas être inférieur aux ${editing.effectif} élève(s) déjà inscrit(s).`,
      });
      return;
    }
    mutation.mutate(data);
  }

  return (
    <Sheet
      title={isEdit ? 'Modifier la classe' : 'Nouvelle classe'}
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
            {isEdit ? 'Enregistrer' : 'Créer'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)}>
        <Field label="Niveau" required hint={isEdit ? 'Non modifiable — identité de la classe.' : undefined}>
          <Select {...register('level')} disabled={isEdit}>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Série" hint={isEdit ? 'Non modifiable — identité de la classe.' : 'Facultatif, à tous les niveaux.'}>
          <Select {...register('series')} disabled={isEdit}>
            <option value="">— Aucune —</option>
            {SERIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Division" hint="Champ libre. Laisser vide s’il n’y a qu’une seule classe à ce niveau/série. Ex. A, B.">
          <Input {...register('tag')} placeholder="Ex. A" />
        </Field>
        <Field
          label="Effectif limite"
          required
          error={errors.capacite?.message}
          hint={isEdit ? `Au moins ${editing?.effectif ?? 0} (élèves déjà inscrits).` : undefined}
        >
          <Input type="number" min={1} {...register('capacite')} aria-invalid={!!errors.capacite} />
        </Field>
        {!isEdit ? (
          <Field label="Professeur principal" hint="Facultatif ici — modifiable depuis la fiche de la classe.">
            <Select {...register('homeroomTeacherId')}>
              <option value="">— À affecter plus tard —</option>
              {(teacherList.data ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nom}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        {errors.root ? <p className="form-error">{errors.root.message}</p> : null}
      </form>
    </Sheet>
  );
}
