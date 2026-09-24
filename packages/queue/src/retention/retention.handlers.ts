/**
 * Domain-logic boundary for `RetentionProcessor` — the job body makes multi-model Prisma
 * queries, tenant context, and audit-log construction (via `DataErasureService`) that belong to
 * `apps/api`'s `data-lifecycle` module, not to this generic queue package. The concrete
 * implementation, `RetentionHandler`, lives in
 * `apps/api/src/data-lifecycle/retention.handler.ts` and is bound to `RETENTION_HANDLERS` in
 * `DataLifecycleModule`. Mirrors `AbandonedShiftHandlers`'s split exactly.
 */
export interface RetentionHandlers {
  runPurge(): Promise<void>;
}

export const RETENTION_HANDLERS = Symbol('RETENTION_HANDLERS');
