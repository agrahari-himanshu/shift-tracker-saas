import { z } from 'zod';
import type { ForgotPasswordRequestDto } from '@shift-tracker/types';

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address'),
}) satisfies z.ZodType<ForgotPasswordRequestDto>;

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
