/**
 * Domain-logic boundary for `AbandonedShiftProcessor` — the three job bodies below make
 * multi-model Prisma queries, use the payroll calculator/policy resolver, tenant context, and
 * audit-log construction that belong to `timelogs` per TDD §8.4/§11, not to this generic queue
 * package. The concrete implementation, `AbandonedShiftHandler`, lives in
 * `apps/api/src/timelogs/abandoned-shift.handler.ts` and is bound to `ABANDONED_SHIFT_HANDLERS`
 * in `TimelogsModule`.
 */
export interface AbandonedShiftHandlers {
  runAlertScan(): Promise<void>;
  runAutoClose(): Promise<void>;
  runAiDraftCleanup(): Promise<void>;
}

export const ABANDONED_SHIFT_HANDLERS = Symbol('ABANDONED_SHIFT_HANDLERS');
