import { z } from 'zod';

export const aiGenerateFormSchema = z.object({
  weekStartDate: z.string().min(1, 'Week start date is required'),
  staffIds: z.array(z.string()).min(1, 'Select at least one staff member'),
});

export type AiGenerateFormValues = z.infer<typeof aiGenerateFormSchema>;
