/**
 * Persistence boundary for `EmailSuppressionProcessor` — kept as an injected interface rather
 * than a direct Prisma dependency so `packages/queue` never needs `@prisma/client` types (see
 * this package's backwards-dependency constraint). The real implementation lives in
 * `apps/api/src/notifications/email-suppression-prisma.repository.ts` and is bound to this
 * token in `NotificationsModule`.
 */
export interface EmailSuppressionRepository {
  upsert(email: string, reason: 'bounce' | 'complaint'): Promise<void>;
}

export const EMAIL_SUPPRESSION_REPOSITORY = Symbol('EMAIL_SUPPRESSION_REPOSITORY');
