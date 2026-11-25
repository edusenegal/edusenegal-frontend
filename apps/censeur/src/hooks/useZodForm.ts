import { useForm, type UseFormProps, type FieldValues, type UseFormReturn } from 'react-hook-form';
import type { ZodType, ZodError, ZodIssue } from 'zod';

/**
 * Résolveur Zod léger pour react-hook-form — pas besoin de @hookform/resolvers.
 *
 * Compatible Zod v4 et react-hook-form v7.
 */
function zodResolver<T extends FieldValues>(schema: ZodType<T>) {
  return async (values: T) => {
    const result = schema.safeParse(values);
    if (result.success) {
      return { values: result.data, errors: {} };
    }
    const fieldErrors: Record<string, { type: string; message: string }> = {};
    for (const issue of (result.error as ZodError).issues as ZodIssue[]) {
      const path = issue.path.join('.');
      if (!fieldErrors[path]) {
        fieldErrors[path] = { type: issue.code, message: issue.message };
      }
    }
    return { values: {} as T, errors: fieldErrors };
  };
}

/**
 * Wrapper autour de `useForm` qui branche un schéma Zod.
 *
 * ```tsx
 * const schema = z.object({ prenom: z.string().min(1, 'Obligatoire') });
 * const { register, handleSubmit, formState: { errors } } = useZodForm(schema);
 * ```
 */
export function useZodForm<T extends FieldValues>(
  schema: ZodType<T>,
  props?: Omit<UseFormProps<T>, 'resolver'>,
): UseFormReturn<T> {
  return useForm<T>({
    ...props,
    resolver: zodResolver(schema),
  });
}
