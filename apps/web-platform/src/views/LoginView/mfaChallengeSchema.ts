import { z } from 'zod';
import type { MfaChallengeRequestDto } from '@shift-tracker/types';

/** Mirrors `web-admin`'s copy — validates against `MfaChallengeRequestDto`'s
 * `code` shape (TDD §6.8): 6-digit TOTP or 6–20 char recovery code. */
export const mfaChallengeSchema = z.object({
  code: z
    .string()
    .min(6, 'Enter your 6-digit code or recovery code')
    .max(20, 'Code is too long'),
}) satisfies z.ZodType<Pick<MfaChallengeRequestDto, 'code'>>;

export type MfaChallengeFormValues = z.infer<typeof mfaChallengeSchema>;
