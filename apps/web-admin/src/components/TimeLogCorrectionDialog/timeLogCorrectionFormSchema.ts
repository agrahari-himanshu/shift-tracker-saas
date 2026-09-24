import { z } from 'zod';
import type { CorrectTimeLogRequestDto } from '@shift-tracker/types';

/**
 * Written against `CorrectTimeLogRequestDto`'s shape (frontend TDD §9). Both
 * time fields are optional ISO-8601 instant strings — a correction may touch only
 * one of them, mirroring the backend `TimeLogsService.correct`'s "at least one
 * field must be supplied" check (a service-level check there, not expressible via
 * `class-validator` decorators alone, so it is not re-validated here either — a
 * known, accepted gap, TDD §10). `reason` is always required.
 *
 * DEVIATION (multiple-breaks-per-shift task, 2026-09-24): `breakStartAt`/`breakEndAt` removed —
 * `CorrectTimeLogRequestDto` no longer carries them now that a `TimeLog` has a `Break[]`
 * relation instead of a flat pair, and no multi-break correction UI/API shape has been designed
 * yet (see that DTO's own doc comment). This form is now clockInAt/clockOutAt-only.
 * TODO(frontend-engineer): once a multi-break correction API shape is decided, this form needs
 * a real per-break editor, not just a type fix.
 */
export const timeLogCorrectionFormSchema = z.object({
  clockInAt: z.string().optional(),
  clockOutAt: z.string().nullish(),
  reason: z.string().min(1, 'A reason is required for every correction'),
}) satisfies z.ZodType<Pick<CorrectTimeLogRequestDto, 'clockInAt' | 'clockOutAt' | 'reason'>>;

export type TimeLogCorrectionFormValues = z.infer<typeof timeLogCorrectionFormSchema>;
