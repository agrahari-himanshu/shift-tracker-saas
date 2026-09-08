import { z } from 'zod';
import type { CreateRestaurantRequestDto } from '@shift-tracker/types';

/**
 * Written against `CreateRestaurantRequestDto`'s shape (frontend TDD §9).
 * Validation rules are maintained separately from the backend's
 * `class-validator` decorators and may drift — a known, accepted gap (TDD §10).
 */
export const restaurantFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  address: z.string().min(1, 'Address is required'),
  timezone: z.string().min(1, 'Timezone is required'),
}) satisfies z.ZodType<Pick<CreateRestaurantRequestDto, 'name' | 'address' | 'timezone'>>;

export type RestaurantFormValues = z.infer<typeof restaurantFormSchema>;
