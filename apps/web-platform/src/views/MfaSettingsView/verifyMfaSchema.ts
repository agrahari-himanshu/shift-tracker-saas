import { z } from 'zod';
import type { VerifyMfaRequestDto } from '@shift-tracker/types';

/** Mirrors `web-admin`'s copy — a 6-digit numeric TOTP code (TDD §6.8). */
export const verifyMfaSchema = z.object({
  code: z
    .string()
    .length(6, 'Enter the 6-digit code from your authenticator app')
    .regex(/^\d{6}$/, 'Code must be 6 digits'),
}) satisfies z.ZodType<VerifyMfaRequestDto>;

export type VerifyMfaFormValues = z.infer<typeof verifyMfaSchema>;
