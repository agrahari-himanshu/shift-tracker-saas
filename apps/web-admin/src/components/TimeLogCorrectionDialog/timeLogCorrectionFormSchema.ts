import { z } from 'zod';
import type { CorrectTimeLogRequestDto } from '@shift-tracker/types';

/**
 * Written against `CorrectTimeLogRequestDto`'s shape (frontend TDD §9). All four
 * time fields are optional ISO-8601 instant strings — a correction may touch only
 * one of them, mirroring the backend `TimeLogsService.correct`'s "at least one
 * field must be supplied" check (a service-level check there, not expressible via
 * `class-validator` decorators alone, so it is not re-validated here either — a
 * known, accepted gap, TDD §10). `reason` is always required.
 */
export const timeLogCorrectionFormSchema = z.object({
  clockInAt: z.string().optional(),
  clockOutAt: z.string().nullish(),
  breakStartAt: z.string().nullish(),
  breakEndAt: z.string().nullish(),
  reason: z.string().min(1, 'A reason is required for every correction'),
}) satisfies z.ZodType<Pick<CorrectTimeLogRequestDto, 'clockInAt' | 'clockOutAt' | 'breakStartAt' | 'breakEndAt' | 'reason'>>;

export type TimeLogCorrectionFormValues = z.infer<typeof timeLogCorrectionFormSchema>;
