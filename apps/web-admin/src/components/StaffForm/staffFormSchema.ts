import { z } from 'zod';
import type { CreateStaffRequestDto } from '@shift-tracker/types';

/**
 * Written against `CreateStaffRequestDto`'s shape (frontend TDD §9). Validation
 * rules (min lengths, positivity) are maintained separately from the backend's
 * `class-validator` decorators and may drift — a known, accepted gap (TDD §10).
 *
 * PIN stays plaintext here and everywhere downstream (this form -> `staffService`
 * -> backend) — the backend hashes it (bcrypt cost-8); this schema never
 * transforms or hashes it client-side.
 */
export const staffFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  pin: z.string().min(4, 'PIN must be at least 4 digits'),
  weeklyHourCap: z.coerce.number().positive('Weekly hour cap must be positive').optional(),
}) satisfies z.ZodType<Pick<CreateStaffRequestDto, 'name' | 'pin' | 'weeklyHourCap'>>;

export type StaffFormValues = z.infer<typeof staffFormSchema>;
