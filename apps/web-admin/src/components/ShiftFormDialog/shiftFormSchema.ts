import { z } from 'zod';

/**
 * Date/time-only shape — `CreateShiftRequestDto`'s ISO-instant `startTime`/
 * `endTime` are assembled by the caller (View) from `date` + these fields.
 */
export const shiftFormSchema = z.object({
  staffId: z.string().min(1, 'Staff member is required'),
  date: z.string().min(1, 'Date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
});

export type ShiftFormValues = z.infer<typeof shiftFormSchema>;
