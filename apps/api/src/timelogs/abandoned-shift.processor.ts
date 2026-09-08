import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { computePaidMinutes } from './payroll-adjustment.calculator';
import { PayrollPolicyResolver } from './payroll-policy-resolver';
import {
  ABANDONED_SHIFT_QUEUE,
  AbandonedShiftJobData,
  ALERT_SCAN_JOB_NAME,
  AUTO_CLOSE_JOB_NAME,
  AI_DRAFT_CLEANUP_JOB_NAME,
  ABANDONED_ALERT_SHIFT_OVERRUN_MINUTES,
  ABANDONED_ALERT_NO_SHIFT_MINUTES,
  AUTO_CLOSE_HARD_CAP_MINUTES,
  ALERT_SCAN_INTERVAL_MS,
  AUTO_CLOSE_INTERVAL_MS,
  AI_DRAFT_BATCH_MAX_AGE_MS,
  AI_DRAFT_CLEANUP_INTERVAL_MS,
} from './abandoned-shift.queue';

/**
 * TDD §8.4 (Abandoned shift handling) / §11 (AI draft-batch cleanup) / §12
 * (`bull:timelog-housekeeping:*`). Three independent repeatable jobs, ONE Worker instance,
 * dispatched on `job.name` — mirroring `EmailSuppressionProcessor`'s Queue+Worker-in-one-class
 * shape (`apps/api/src/notifications/email-suppression.processor.ts`). All three write to
 * `AuditLog` directly via `AuditLogService` — they run with no HTTP request/`req.user` at all,
 * so they can't go through `AuditLogInterceptor`'s `@Audit(...)` decorator mechanism the way
 * controller writes do.
 *
 * The AI-schedule draft-batch cleanup job (`runAiDraftCleanup`) lives here rather than in
 * `schedules-ai` per the 2026-09-08 product-owner revision note directly above TDD §12's
 * `bull:timelog-housekeeping:*` key-table row: a second, independently-coded BullMQ `Worker`
 * pointed at this same queue name would be a competing consumer that silently no-ops job types
 * it doesn't recognize — the fix is one Worker (owned here) dispatching on `job.name`, not a
 * second queue. `schedules-ai` has no Worker of its own for this job; it only depends on this
 * queue's name/job-name contract (imported from `abandoned-shift.queue.ts`), never its internals.
 *
 * `runAlertScan`/`runAutoClose`/`runAiDraftCleanup` are exposed as public methods (not just
 * invoked from inside the BullMQ `Worker` callback) specifically so tests can call them directly
 * and deterministically, rather than waiting on real repeat intervals or BullMQ's own scheduler.
 */
@Injectable()
export class AbandonedShiftProcessor implements OnModuleInit, OnModuleDestroy {
  private queue?: Queue<AbandonedShiftJobData>;
  private worker?: Worker<AbandonedShiftJobData>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
    private readonly policyResolver: PayrollPolicyResolver,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('AbandonedShiftProcessor');
  }

  onModuleInit() {
    const connection = { url: this.config.get<string>('REDIS_URL', 'redis://localhost:6379') };
    this.queue = new Queue<AbandonedShiftJobData>(ABANDONED_SHIFT_QUEUE, { connection });
    this.worker = new Worker<AbandonedShiftJobData>(
      ABANDONED_SHIFT_QUEUE,
      async (job) => {
        if (job.name === ALERT_SCAN_JOB_NAME) {
          await this.runAlertScan();
        } else if (job.name === AUTO_CLOSE_JOB_NAME) {
          await this.runAutoClose();
        } else if (job.name === AI_DRAFT_CLEANUP_JOB_NAME) {
          await this.runAiDraftCleanup();
        }
      },
      { connection },
    );
    this.worker.on('failed', (job, err) => {
      // TDD §12's BullMQ failure-mode rule: a queue failure delays this job, it never fails an
      // HTTP request — these are self-scheduled repeatable jobs with no caller waiting on them
      // (unlike, say, an AI-generation job kicked off by a controller), so "delay" here just
      // means BullMQ's own retry/backoff runs on the next tick; kiosk clock-in/out is
      // unaffected either way.
      this.logger.error({ err, jobId: job?.id }, 'timelog-housekeeping job failed');
    });

    this.queue
      .add(ALERT_SCAN_JOB_NAME, {}, { repeat: { every: ALERT_SCAN_INTERVAL_MS }, jobId: ALERT_SCAN_JOB_NAME })
      .catch((err) => this.logger.error({ err }, 'failed to schedule alert-scan repeatable job'));
    this.queue
      .add(AUTO_CLOSE_JOB_NAME, {}, { repeat: { every: AUTO_CLOSE_INTERVAL_MS }, jobId: AUTO_CLOSE_JOB_NAME })
      .catch((err) => this.logger.error({ err }, 'failed to schedule auto-close repeatable job'));
    this.queue
      .add(
        AI_DRAFT_CLEANUP_JOB_NAME,
        {},
        { repeat: { every: AI_DRAFT_CLEANUP_INTERVAL_MS }, jobId: AI_DRAFT_CLEANUP_JOB_NAME },
      )
      .catch((err) => this.logger.error({ err }, 'failed to schedule ai-schedule-draft-cleanup repeatable job'));
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  /**
   * TDD §8.4 alert scan — every 5 minutes: open TimeLogs (`clockOutAt IS NULL`,
   * `abandonedAlertSentAt IS NULL`) where either (a) a matching Shift's `endTime` has passed by
   * more than 1 hour, or (b) there's no matching Shift and `clockInAt` is more than 12 hours in
   * the past. `TimeLog` has no FK to `Shift` — matching is a best-effort staffId+restaurantId+
   * time-overlap heuristic per §8.4's own caveat, not a guaranteed match.
   *
   * Iterates per-company (via `runWithTenantContext`) rather than querying `TimeLog` on the
   * default unscoped `PrismaService` directly — `TimeLog`/`Shift` are both tenant-scoped models
   * (TDD §4.1) whose Prisma middleware fail-closed throws with no `companyId` in context. This
   * is the one legal way for a cross-tenant system job to touch them without repurposing
   * `platform-admin`'s dedicated `platformPrisma` bypass (this job is not part of that module).
   */
  async runAlertScan(): Promise<void> {
    const companies = await this.prisma.company.findMany({ select: { id: true } });
    const now = new Date();

    for (const { id: companyId } of companies) {
      await runWithTenantContext({ companyId }, async () => {
        const openTimeLogs = await this.prisma.timeLog.findMany({
          where: { clockOutAt: null, abandonedAlertSentAt: null, isDeleted: false },
        });

        for (const timeLog of openTimeLogs) {
          const overlappingShift = await this.prisma.shift.findFirst({
            where: {
              staffId: timeLog.staffId,
              restaurantId: timeLog.restaurantId,
              startTime: { lte: timeLog.clockInAt },
              endTime: { gte: timeLog.clockInAt },
              isDeleted: false,
            },
          });

          const isAbandoned = overlappingShift
            ? now.getTime() - overlappingShift.endTime.getTime() > ABANDONED_ALERT_SHIFT_OVERRUN_MINUTES * 60_000
            : now.getTime() - timeLog.clockInAt.getTime() > ABANDONED_ALERT_NO_SHIFT_MINUTES * 60_000;

          if (!isAbandoned) continue;

          // TDD §13.3: the `TimeLog` write and its `AuditLog` row must commit or fail together
          // — two separately-awaited statements would let a crash between them leave an
          // un-audited write. Batched as one array-form `$transaction`, same pattern already
          // used elsewhere in this codebase for RLS session-context propagation.
          await this.prisma.$transaction([
            this.prisma.timeLog.update({ where: { id: timeLog.id }, data: { abandonedAlertSentAt: now } }),
            this.auditLogService.buildRecordOp({
              companyId,
              restaurantId: timeLog.restaurantId,
              actorUserId: null,
              action: 'timelog.abandoned_alert',
              entityType: 'TimeLog',
              entityId: timeLog.id,
              metadata: { staffId: timeLog.staffId, clockInAt: timeLog.clockInAt },
            }),
          ]);
          // TDD §10's `timelog.abandoned_alert` real-time event to `restaurant:<restaurantId>`
          // is NOT emitted here — `RealtimeModule` (apps/api/src/realtime/realtime.module.ts)
          // has no gateway built yet in this codebase (still an empty scaffold). The AuditLog
          // row above is the durable record that this fired exactly once for this TimeLog
          // (`abandonedAlertSentAt` guards re-firing across scan runs); wiring the socket
          // emission is flagged as follow-up once `realtime` exists — see final report.
        }
      });
    }
  }

  /**
   * TDD §8.4 safety-net auto-close — hourly: open TimeLogs where `clockInAt` is more than 16
   * hours in the past get `clockOutAt = clockInAt + 16h` and §8.1's `computePaidMinutes` run
   * against that synthetic end time. This is explicitly NOT a guess at the real clock-out value
   * (FDD §12's banned-terminology principle) — `autoClosedAt` non-null is the signal a manager
   * still needs to run §8.3's correction flow once they know the actual time.
   */
  async runAutoClose(): Promise<void> {
    const companies = await this.prisma.company.findMany({ select: { id: true } });
    const cutoff = new Date(Date.now() - AUTO_CLOSE_HARD_CAP_MINUTES * 60_000);

    for (const { id: companyId } of companies) {
      await runWithTenantContext({ companyId }, async () => {
        const overdueTimeLogs = await this.prisma.timeLog.findMany({
          where: { clockOutAt: null, isDeleted: false, clockInAt: { lt: cutoff } },
        });

        for (const timeLog of overdueTimeLogs) {
          const clockOutAt = new Date(timeLog.clockInAt.getTime() + AUTO_CLOSE_HARD_CAP_MINUTES * 60_000);
          const policy = await this.policyResolver.resolve(timeLog.restaurantId, companyId);
          const { breakMinutes, paidMinutes } = computePaidMinutes({
            clockInAt: timeLog.clockInAt,
            clockOutAt,
            breakStartAt: timeLog.breakStartAt,
            breakEndAt: timeLog.breakEndAt,
            policy,
          });

          const before = timeLog;
          const autoClosedAt = new Date();
          // Computed deterministically from the literal values about to be written (not read
          // back from the DB) — the audit-metadata `after` snapshot and the actual `UPDATE`
          // data must be identical, and building both from the same source is what guarantees
          // that, since the two writes below are batched (can't sequence "read the update's
          // result, then build the audit row" within one array-form `$transaction`).
          const after = {
            ...before,
            clockOutAt,
            breakMinutes,
            paidMinutes,
            autoClosedAt,
            adjustmentPolicySnapshot: policy ?? null,
          };

          // TDD §13.3: same "commit or fail together" requirement as the alert-scan job above
          // — this is a payroll-affecting write (`paidMinutes`), so an un-audited partial
          // commit is exactly the gap this batching closes. `buildRecordOp`'s metadata
          // captures the full pre-write row (not just a diff), matching §13.3's TimeLog
          // requirement.
          await this.prisma.$transaction([
            this.prisma.timeLog.update({
              where: { id: timeLog.id },
              data: {
                clockOutAt,
                breakMinutes,
                paidMinutes,
                autoClosedAt,
                adjustmentPolicySnapshot: policy ? (policy as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
              },
            }),
            this.auditLogService.buildRecordOp({
              companyId,
              restaurantId: timeLog.restaurantId,
              actorUserId: null,
              action: 'timelog.auto_closed',
              entityType: 'TimeLog',
              entityId: timeLog.id,
              metadata: { before, after },
            }),
          ]);
        }
      });
    }
  }

  /**
   * TDD §11's daily cleanup: soft-deletes any unpublished `AI_GENERATED` `Shift` row older than
   * 7 days. Relocated from `schedules-ai`'s `AiScheduleProcessor` onto this shared queue/Worker
   * per the 2026-09-08 product-owner revision note above TDD §12's key table — logic unchanged,
   * only the queue/Worker it runs on moved. Iterates per-company via `runWithTenantContext`,
   * same reasoning as `runAlertScan`/`runAutoClose` above — `Shift` is tenant-scoped and this
   * system job has no request-bound tenant context of its own.
   */
  async runAiDraftCleanup(): Promise<void> {
    const companies = await this.prisma.company.findMany({ select: { id: true } });
    const cutoff = new Date(Date.now() - AI_DRAFT_BATCH_MAX_AGE_MS);

    for (const { id: companyId } of companies) {
      await runWithTenantContext({ companyId }, async () => {
        const stale = await this.prisma.shift.findMany({
          where: { source: 'AI_GENERATED', publishedAt: null, isDeleted: false, createdAt: { lt: cutoff } },
          select: { id: true, draftBatchId: true, restaurantId: true },
        });
        if (stale.length === 0) return;

        await this.prisma.shift.updateMany({
          where: { id: { in: stale.map((s) => s.id) } },
          data: { isDeleted: true },
        });

        const byBatch = new Map<string, { restaurantId: string; shiftIds: string[] }>();
        for (const row of stale) {
          const key = row.draftBatchId ?? row.id;
          const entry = byBatch.get(key) ?? { restaurantId: row.restaurantId, shiftIds: [] };
          entry.shiftIds.push(row.id);
          byBatch.set(key, entry);
        }
        for (const [draftBatchId, entry] of byBatch) {
          await this.auditLogService.record({
            companyId,
            restaurantId: entry.restaurantId,
            actorUserId: null,
            action: 'shift.ai_draft_batch_expired',
            entityType: 'Shift',
            entityId: draftBatchId,
            metadata: { shiftIds: entry.shiftIds, count: entry.shiftIds.length },
          });
        }
      });
    }
  }
}
