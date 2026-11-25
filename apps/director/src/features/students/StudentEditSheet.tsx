import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button, DateInput, Field, Input, Select, Sheet } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { useZodForm } from '@/hooks/useZodForm';
import { frToISO, isoToFR } from '@/utils/format';
import type { Student, StudentStatus } from '@/types/domain';

interface StudentEditSheetProps {
  open: boolean;
  onClose(): void;
  student: Student | null;
}

const editSchema = z.object({
  tel: z.string(),
  parent: z.string(),
  dateNaissance: z.string(),
  statut: z.enum(['actif', 'suspendu', 'transfere']),
});

type EditForm = z.infer<typeof editSchema>;

export function StudentEditSheet({ open, onClose, student }: StudentEditSheetProps) {
  const { students } = useServices();
  const queryClient = useQueryClient();

  const { register, handleSubmit, reset } = useZodForm(
    editSchema,
    { defaultValues: { tel: '', parent: '', dateNaissance: '', statut: 'actif' as const } },
  );

  useEffect(() => {
    if (open && student) {
      reset({
        tel: student.tel,
        parent: student.parent,
        dateNaissance: frToISO(student.dateNaissance),
        statut: student.statut as EditForm['statut'],
      });
    }
  }, [open, student, reset]);

  const mutation = useMutation({
    mutationFn: (data: EditForm) =>
      students.update(student!.id, {
        tel: data.tel,
        parent: data.parent,
        dateNaissance: isoToFR(data.dateNaissance),
        statut: data.statut as StudentStatus,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['students-page'] });
      onClose();
    },
  });

  if (!student) return null;

  function onSubmit(data: EditForm) {
    mutation.mutate(data);
  }

  return (
    <Sheet
      title={`${student.prenom} ${student.nom}`}
      open={open}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)}>
        <Field label="Date de naissance" required>
          <DateInput id="m-naissance" {...register('dateNaissance')} />
        </Field>
        <Field label="Parent / tuteur">
          <Input id="m-parent" {...register('parent')} />
        </Field>
        <Field label="Téléphone">
          <Input id="m-tel" {...register('tel')} />
        </Field>
        <Field label="Statut">
          <Select id="m-statut" {...register('statut')}>
            <option value="actif">Actif</option>
            <option value="suspendu">Suspendu</option>
            <option value="transfere">Transféré</option>
          </Select>
        </Field>
      </form>
    </Sheet>
  );
}
