import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button, Field, Input, Sheet } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { useZodForm } from '@/hooks/useZodForm';
import { AppError } from '@/services/errors';

interface SubjectFormSheetProps {
  open: boolean;
  onClose(): void;
}

const subjectSchema = z.object({
  code: z.string().min(1, 'Le code est obligatoire'),
  nom: z.string().min(1, 'Le nom de la matière est obligatoire'),
  optionnelle: z.boolean(),
});

type SubjectForm = z.infer<typeof subjectSchema>;

export function SubjectFormSheet({ open, onClose }: SubjectFormSheetProps) {
  const { subjects } = useServices();
  const queryClient = useQueryClient();

  const { register, handleSubmit, reset, setError: setFormError, formState: { errors } } = useZodForm(
    subjectSchema,
    { defaultValues: { code: '', nom: '', optionnelle: false } },
  );

  const mutation = useMutation({
    mutationFn: (data: SubjectForm) => subjects.create({ code: data.code.trim(), nom: data.nom.trim(), optionnelle: data.optionnelle }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subjects'] });
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      setFormError('root', {
        message: err instanceof AppError ? err.message : 'Création impossible.',
      });
    },
  });

  function onSubmit(data: SubjectForm) {
    mutation.mutate(data);
  }

  return (
    <Sheet
      title="Nouvelle matière"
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
        <Field label="Code" required error={errors.code?.message}>
          <Input {...register('code')} placeholder="Ex. SVT" aria-invalid={!!errors.code} style={{ textTransform: 'uppercase' }} />
        </Field>
        <Field label="Nom" required error={errors.nom?.message}>
          <Input {...register('nom')} placeholder="Ex. Sciences de la Vie et de la Terre" aria-invalid={!!errors.nom} />
        </Field>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 4 }}>
          <input type="checkbox" {...register('optionnelle')} aria-label="Matière optionnelle" />
          Matière optionnelle
        </label>
        {errors.root ? <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: 8 }}>{errors.root.message}</p> : null}
      </form>
    </Sheet>
  );
}
