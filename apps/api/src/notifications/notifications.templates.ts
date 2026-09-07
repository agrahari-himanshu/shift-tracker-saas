/**
 * TDD §6.6 — three v1 templates, rendered server-side with the minimum variables needed
 * (a link + expiry). No user-supplied HTML.
 */
export type NotificationTemplateKey = 'email-verification' | 'password-reset' | 'invite';

export interface TemplateVariables {
  link: string;
  expiresInHours?: number;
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
    default:
      throw new Error(`Unknown notification template: ${template}`);
  }
}
