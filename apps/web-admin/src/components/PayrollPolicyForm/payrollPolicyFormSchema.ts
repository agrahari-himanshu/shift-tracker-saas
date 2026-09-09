import { z } from 'zod';
import type { UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';

/**
 * Written against `UpsertPayrollPolicyRequestDto`'s shape (frontend TDD §9).
 * Validation rules are maintained separately from the backend's
 * `class-validator` decorators and may drift — a known, accepted gap (TDD §10).
 */
export const payrollPolicyFormSchema = z.object({
  roundingIncrementMinutes: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  roundingDirection: z.enum(['UP', 'DOWN', 'NEAREST']),
  gracePeriodMinutes: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  autoDeductBreakMinutes: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  autoDeductBreakThresholdMinutes: z.coerce.number().int().min(0).nullable().optional(),
}) satisfies z.ZodType<UpsertPayrollPolicyRequestDto>;

export type PayrollPolicyFormValues = z.infer<typeof payrollPolicyFormSchema>;
