export const EMAIL_ADAPTER = Symbol('EMAIL_ADAPTER');

export interface EmailAdapter {
  sendEmail(to: string, subject: string, text: string): Promise<void>;
}
