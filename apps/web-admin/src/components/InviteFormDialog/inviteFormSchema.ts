import { z } from 'zod';
import type { InviteRequestDto } from '@shift-tracker/types';

/**
 * Written against `InviteRequestDto`'s shape (frontend TDD §9) — narrowed to the
 * email-only field this phase actually collects (plan §1); `role` is supplied by
 * the caller, not the form, since it's implicitly 'OWNER' this phase.
 */
export const inviteFormSchema = z.object({
  invitedEmail: z.string().email('Enter a valid email address'),
}) satisfies z.ZodType<Pick<InviteRequestDto, 'invitedEmail'>>;

export type InviteFormValues = z.infer<typeof inviteFormSchema>;
