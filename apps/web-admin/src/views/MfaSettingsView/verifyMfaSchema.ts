import { z } from 'zod';
import type { VerifyMfaRequestDto } from '@shift-tracker/types';

/** Validates against `VerifyMfaRequestDto` (TDD §6.8) — a 6-digit numeric TOTP
 * code, mirroring the backend's `Length(6, 6)` + digit-only `Matches` rule,
 * kept separately per frontend TDD §9. */
export const verifyMfaSchema = z.object({
  code: z
    .string()
    .length(6, 'Enter the 6-digit code from your authenticator app')
    .regex(/^\d{6}$/, 'Code must be 6 digits'),
}) satisfies z.ZodType<VerifyMfaRequestDto>;

export type VerifyMfaFormValues = z.infer<typeof verifyMfaSchema>;
