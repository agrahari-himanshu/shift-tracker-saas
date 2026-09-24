import { z } from 'zod';
import type { MfaChallengeRequestDto } from '@shift-tracker/types';

/**
 * Validates against `MfaChallengeRequestDto`'s `code` shape (TDD §6.8): a
 * 6-digit TOTP code or a 6–20 char recovery code, same `MinLength(6)`/
 * `MaxLength(20)` backend `class-validator` bounds — kept separately per
 * frontend TDD §9, so a backend rule change here is a manual sync, not
 * codegen.
 */
export const mfaChallengeSchema = z.object({
  code: z
    .string()
    .min(6, 'Enter your 6-digit code or recovery code')
    .max(20, 'Code is too long'),
}) satisfies z.ZodType<Pick<MfaChallengeRequestDto, 'code'>>;

export type MfaChallengeFormValues = z.infer<typeof mfaChallengeSchema>;
