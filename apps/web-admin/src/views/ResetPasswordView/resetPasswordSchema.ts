import { z } from 'zod';

/** Written against `ResetPasswordRequestDto`'s shape, minus `token` — the token
 * comes from the route query string (Page layer), not the form fields. */
export const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
