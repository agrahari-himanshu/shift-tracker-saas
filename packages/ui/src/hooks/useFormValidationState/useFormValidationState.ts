import { useForm, UseFormProps, UseFormReturn, FieldValues, Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ZodType } from 'zod';

/**
 * Pure hook (frontend TDD §4.1/§9) — thin wrapper pinning every form in every app
 * to the same `react-hook-form` + `zod` convention. Never fetches or reads context;
 * the schema and default values come in as arguments, a `UseFormReturn` goes out.
 */
export function useFormValidationState<Schema extends FieldValues>(
  schema: ZodType<Schema>,
  options?: Omit<UseFormProps<Schema>, 'resolver'>,
): UseFormReturn<Schema> {
  return useForm<Schema>({
    ...options,
    // zod v4's `ZodType<Output, Input>` generic shape and react-hook-form's
    // `Resolver<TFieldValues>` don't unify cleanly through inference here —
    // the resolver is still exercised at runtime against the real schema
    // (covered by useFormValidationState.test.ts), this cast only papers
    // over a type-level mismatch between the two libraries' generics.
    resolver: zodResolver(schema as never) as unknown as Resolver<Schema>,
  });
}
