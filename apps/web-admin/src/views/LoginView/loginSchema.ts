import { z } from 'zod';
import type { LoginRequestDto } from '@shift-tracker/types';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
}) satisfies z.ZodType<LoginRequestDto>;

export type LoginFormValues = z.infer<typeof loginSchema>;
