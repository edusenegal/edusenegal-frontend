import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button, DateInput, Field, Input, Select, Sheet } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { useZodForm } from '@/hooks/useZodForm';
import { AppError } from '@/services/errors';
import { isoToFR, todayISO } from '@/utils/format';
import type { Student } from '@/types/domain';

interface StudentFormSheetProps {
  open: boolean;
  onClose(): void;
  /** Présélectionne la classe — utile depuis la fiche d'une classe. */
  defaultClassId?: string;
}

const studentSchema = z.object({
  prenom: z.string().min(1, 'Le prénom est obligatoire'),
  nom: z.string().min(1, 'Le nom est obligatoire'),
  sexe: z.enum(['F', 'M']),
  classeId: z.string(),
  dateNaissance: z.string(),
  tel: z.string(),
  parentPrenom: z.string(),
  parentNom: z.string(),
  parentTel: z.string(),
});

type StudentForm = z.infer<typeof studentSchema>;

/**
 * Création d'un élève.
 *
 * Champs calqués sur `CreateUserRequest` côté backend (user-service) :
 * prénom/nom/sexe/date de naissance/téléphone/classe — un seul tuteur ici
 * (`parent`, texte libre), le backend acceptant jusqu'à 3 `parentIds` une
 * fois les comptes parents reliés, hors périmètre de cette branche mock.
 *
 * La classe est obligatoire quand on crée DEPUIS la fiche d'une classe
 * (`defaultClassId` posé par `ClassDetailPage`), mais optionnelle depuis la
 * liste « Élèves » générale (nouvelle demande direction) — dans ce dernier
 * cas on bascule après coup sur la fiche détail du nouvel élève pour lui
 * assigner une classe (`StudentDetailPage`, action « Assigner une classe »).
 */
export function StudentFormSheet({ open, onClose, defaultClassId }: StudentFormSheetProps) {
  const { students, classes } = useServices();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const classRequired = Boolean(defaultClassId);

  const classList = useQuery({ queryKey: ['classes'], queryFn: () => classes.list(), enabled: open });

  const { register, handleSubmit, reset, setError: setFormError, formState: { errors } } = useZodForm(
    studentSchema,
    {
      defaultValues: {
        prenom: '',
        nom: '',
        sexe: 'F' as const,
        classeId: defaultClassId ?? '',
        dateNaissance: '',
        tel: '',
        parentPrenom: '',
        parentNom: '',
        parentTel: '',
      },
    },
  );

  useEffect(() => {
    if (open) reset({ prenom: '', nom: '', sexe: 'F', classeId: defaultClassId ?? '', dateNaissance: '', tel: '', parentPrenom: '', parentNom: '', parentTel: '' });
  }, [open, defaultClassId, reset]);

  const mutation = useMutation({
    mutationFn: (data: StudentForm) =>
      students.create({
        prenom: data.prenom.trim(),
        nom: data.nom.trim(),
        sexe: data.sexe as Student['sexe'],
        classeId: data.classeId || undefined,
        dateNaissance: data.dateNaissance ? isoToFR(data.dateNaissance) : isoToFR(todayISO()),
        tel: data.tel.trim() || '—',
        parent: data.parentTel.trim()
          ? { firstName: data.parentPrenom.trim(), lastName: data.parentNom.trim(), phone: data.parentTel.trim() }
          : undefined,
      }),
    onSuccess: (created, variables) => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['students-page'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      if (variables.classeId) queryClient.invalidateQueries({ queryKey: ['class', variables.classeId] });
      reset();
      onClose();
      if (!defaultClassId) navigate(`/eleves/${created.id}`);
    },
    onError: (err: unknown) => {
      setFormError('root', {
        message: err instanceof AppError ? err.message : 'Création impossible.',
      });
    },
  });

  function onSubmit(data: StudentForm) {
    if (classRequired && !data.classeId) {
      setFormError('classeId', { message: "Choisissez la classe de l'élève." });
      return;
    }
    mutation.mutate(data);
  }

  return (
    <Sheet
      title="Nouvel élève"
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
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Prénom" required error={errors.prenom?.message}>
            <Input {...register('prenom')} placeholder="Ex. Awa" aria-invalid={!!errors.prenom} />
          </Field>
          <Field label="Nom" required error={errors.nom?.message}>
            <Input {...register('nom')} placeholder="Ex. Ndiaye" aria-invalid={!!errors.nom} />
          </Field>
        </div>
        <Field label="Classe" required={classRequired} error={errors.classeId?.message}>
          <Select {...register('classeId')} aria-invalid={!!errors.classeId}>
            <option value="">{classRequired ? '— Choisir une classe —' : '— Sans classe pour le moment —'}</option>
            {classList.data?.map((c) => (
              <option key={c.id} value={c.id} disabled={c.effectif >= c.capacite}>
                {c.name} ({c.effectif}/{c.capacite}
                {c.effectif >= c.capacite ? ' — complète' : ''})
              </option>
            ))}
          </Select>
          {!classRequired ? (
            <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
              Vous pourrez assigner une classe depuis la fiche de l'élève juste après.
            </p>
          ) : null}
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Sexe" required>
            <Select {...register('sexe')}>
              <option value="F">Féminin</option>
              <option value="M">Masculin</option>
            </Select>
          </Field>
          <Field label="Date de naissance">
            <DateInput {...register('dateNaissance')} />
          </Field>
        </div>
        <Field label="Téléphone (élève ou tuteur)">
          <Input {...register('tel')} />
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Prénom du parent / tuteur">
            <Input {...register('parentPrenom')} placeholder="Ex. Fatou" />
          </Field>
          <Field label="Nom du parent / tuteur">
            <Input {...register('parentNom')} placeholder="Ex. Ndiaye" />
          </Field>
        </div>
        <Field label="Téléphone du parent / tuteur">
          <Input {...register('parentTel')} placeholder="Ex. 77 123 45 67" />
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
            Si ce numéro existe déjà, le parent est relié automatiquement ; sinon son compte est créé.
          </p>
        </Field>
        {errors.root ? <p style={{ color: 'var(--color-danger)', fontSize: 13 }}>{errors.root.message}</p> : null}
      </form>
    </Sheet>
  );
}
