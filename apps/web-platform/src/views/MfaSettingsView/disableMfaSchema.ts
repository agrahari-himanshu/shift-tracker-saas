import { z } from 'zod';
import type { DisableMfaRequestDto } from '@shift-tracker/types';

/** Mirrors `web-admin`'s copy — password + a TOTP or recovery code (TDD §6.8). */
export const disableMfaSchema = z.object({
  password: z.string().min(1, 'Password is required'),
  code: z.string().min(6, 'Enter your 6-digit code or recovery code').max(20, 'Code is too long'),
}) satisfies z.ZodType<DisableMfaRequestDto>;

export type DisableMfaFormValues = z.infer<typeof disableMfaSchema>;
