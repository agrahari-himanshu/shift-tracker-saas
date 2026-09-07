import { z } from 'zod';
import type { SignupRequestDto } from '@shift-tracker/types';

/** Written against `SignupRequestDto`'s shape (frontend TDD §9). */
export const signupSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  companyName: z.string().min(1, 'Company name is required'),
}) satisfies z.ZodType<SignupRequestDto>;

export type SignupFormValues = z.infer<typeof signupSchema>;
