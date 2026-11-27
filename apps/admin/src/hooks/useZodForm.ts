import { useForm, type FieldValues, type Resolver, type UseFormProps, type UseFormReturn } from 'react-hook-form';
import type { ZodError, ZodIssue, ZodType } from 'zod';

/**
 * Résolveur Zod léger pour react-hook-form — pas besoin de @hookform/resolvers.
 *
 * Compatible Zod v4 et react-hook-form v7.
 */
function zodResolver<T extends FieldValues>(schema: ZodType<T>): Resolver<T, unknown, T> {
  return async (values) => {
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
    // `ResolverError.values` est typé `Record<string, never>` : aucune valeur
    // n'est remontée quand la validation échoue.
    return { values: {}, errors: fieldErrors } as ReturnType<Resolver<T, unknown, T>> extends Promise<infer R>
      ? R
      : never;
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
  props?: Omit<UseFormProps<T, unknown, T>, 'resolver'>,
): UseFormReturn<T, unknown, T> {
  return useForm<T, unknown, T>({
    ...props,
    resolver: zodResolver(schema),
  });
}
