export const EMAIL_SUPPRESSION_QUEUE = 'email-suppression';

export interface EmailSuppressionJobData {
  email: string;
  reason: 'bounce' | 'complaint';
}
