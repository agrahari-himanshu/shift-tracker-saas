/**
 * TDD §6.6 — v1 templates, rendered server-side with the minimum variables needed (a link +
 * expiry, or — for the BILLING_FDD §7/§8 (Phase B2) billing templates below — no link at all,
 * since neither is asking the recipient to click through to complete an action, just informing
 * them). No user-supplied HTML.
 */
export type NotificationTemplateKey =
  | 'email-verification'
  | 'password-reset'
  | 'invite'
  | 'trial-will-end'
  | 'invoice-payment-failed';

export interface TemplateVariables {
  link?: string;
  expiresInHours?: number;
  /** BILLING_FDD §7 (Phase B2) — used by 'trial-will-end'. */
  trialEndsAt?: Date;
  /** BILLING_FDD §8 (Phase B2) — used by 'invoice-payment-failed'. */
  companyName?: string;
}

export function renderTemplate(template: NotificationTemplateKey, vars: TemplateVariables): { subject: string; text: string } {
  switch (template) {
    case 'email-verification':
      return {
        subject: 'Verify your Shift Tracker email',
        text: `Welcome to Shift Tracker. Verify your email: ${vars.link} (expires in ${vars.expiresInHours ?? 24}h)`,
      };
    case 'password-reset':
      return {
        subject: 'Reset your Shift Tracker password',
        text: `Reset your password: ${vars.link} (expires in ${vars.expiresInHours ?? 1}h)`,
      };
    case 'invite':
      return {
        subject: "You've been invited to Shift Tracker",
        text: `Accept your invite: ${vars.link} (expires in ${vars.expiresInHours ?? 168}h)`,
      };
    case 'trial-will-end':
      return {
        subject: 'Your Shift Tracker trial is ending soon',
        text: `Your trial ends on ${vars.trialEndsAt?.toISOString() ?? 'soon'}. Add a payment method to keep your current plan's features after that date.`,
      };
    case 'invoice-payment-failed':
      return {
        subject: 'A payment on your Shift Tracker account failed',
        text: `We were unable to process a recent payment for ${vars.companyName ?? 'your company'}'s subscription. Please check your payment method to avoid losing access to paid features.`,
      };
    default:
      throw new Error(`Unknown notification template: ${template}`);
  }
}
