import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { GEMINI_SCHEDULE_CLIENT, GeminiScheduleClient } from './gemini-schedule-client';
import { AI_SCHEDULE_QUEUE, GENERATE_JOB_NAME, AiScheduleJobData } from './ai-schedule.queue';

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  if (value && typeof value === 'object' && 'toNumber' in value) {
    return (value as { toNumber(): number }).toNumber();
  }
  return null;
}

/**
 * TDD §11 (AI Schedule Generation Pipeline) / §12. Mirrors `AbandonedShiftProcessor`'s
 * Queue+Worker-in-one-class shape, but owns only one queue/job now:
 *
 *  - `ai-schedule` (`bull:ai-schedule:*`): one-shot `generate` jobs enqueued per
 *    `POST /restaurants/:id/schedules/ai-generate` call.
 *
 * The daily unpublished-draft-batch cleanup job that used to live here (`runDraftCleanup`, on
 * its own `ai-schedule-housekeeping` queue) has moved to `AbandonedShiftProcessor.
 * runAiDraftCleanup` on the shared `timelog-housekeeping` queue, per the 2026-09-08
 * product-owner revision note above TDD §12's key table (see `ai-schedule.queue.ts`'s doc
 * comment). This module no longer provisions a second queue or Worker for it.
 *
 * `runGenerate` is public so tests can invoke it directly and deterministically, same reasoning
 * as `AbandonedShiftProcessor`.
 */
@Injectable()
export class AiScheduleProcessor implements OnModuleInit, OnModuleDestroy {
  private queue?: Queue<AiScheduleJobData>;
  private worker?: Worker<AiScheduleJobData>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
    @Inject(GEMINI_SCHEDULE_CLIENT) private readonly geminiClient: GeminiScheduleClient,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('AiScheduleProcessor');
  }

  onModuleInit() {
    const connection = { url: this.config.get<string>('REDIS_URL', 'redis://localhost:6379') };

    this.queue = new Queue<AiScheduleJobData>(AI_SCHEDULE_QUEUE, { connection });
    this.worker = new Worker<AiScheduleJobData>(
      AI_SCHEDULE_QUEUE,
      async (job) => {
        if (job.name === GENERATE_JOB_NAME) {
          await this.runGenerate(job.data);
        }
      },
      { connection },
    );
    this.worker.on('failed', (job, err) => {
      // TDD §12's BullMQ failure-mode rule: a queue failure delays this job, never fails an
      // HTTP request — `POST /restaurants/:id/schedules/ai-generate` already returned `{jobId}`
      // before this runs. BullMQ's own `attempts`/`backoff` (set at enqueue time, §11) retries.
      this.logger.error({ err, jobId: job?.id }, 'ai-schedule generate job failed');
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  /**
   * Enqueues one `generate` job. `jobId` is set to `data.draftBatchId` explicitly — this is
   * exactly the `jobId` the controller returns to the caller and the value later `Shift` rows'
   * `draftBatchId` carries, so `POST .../publish` needs no second lookup table to go from
   * "the job the caller kicked off" to "the batch of Shift rows it produced."
   *
   * `attempts: 3` + exponential backoff — TDD §11: "If Gemini errors or times out, the job
   * fails and BullMQ's retry policy (3 attempts, exponential backoff) applies."
   */
  async enqueueGenerate(data: AiScheduleJobData): Promise<void> {
    await this.queue!.add(GENERATE_JOB_NAME, data, {
      jobId: data.draftBatchId,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
    });
  }

  /**
   * TDD §11 — calls Gemini, parses the response into a batch of draft `Shift` rows
   * (`source: AI_GENERATED`, `draftBatchId`, `publishedAt: null`) in one transaction: "a failure
   * never partially writes shifts." Runs inside `runWithTenantContext` (like
   * `AbandonedShiftProcessor`) since `Shift`/`Staff`/`Restaurant` are tenant-scoped models and
   * this job has no HTTP request/`TenantGuard` to establish that context.
   */
  async runGenerate(data: AiScheduleJobData): Promise<void> {
    await runWithTenantContext({ companyId: data.companyId }, async () => {
      const restaurant = await this.prisma.restaurant.findUnique({ where: { id: data.restaurantId } });
      if (!restaurant || restaurant.isDeleted) {
        // Restaurant was deleted between enqueue and processing — nothing left to generate for.
        return;
      }

      const staff = await this.prisma.staff.findMany({
        where: { id: { in: data.constraints.staffIds }, restaurantId: data.restaurantId, isDeleted: false },
      });
      if (staff.length === 0) return;

      const suggestions = await this.geminiClient.generateSchedule({
        weekStartDate: data.weekStartDate,
        restaurantTimezone: restaurant.timezone,
        staff: staff.map((s) => ({ id: s.id, name: s.name, weeklyHourCapHours: toNumber(s.weeklyHourCap) })),
        targetHoursPerStaff: data.constraints.targetHoursPerStaff,
      });

      // Never trust the model's output blindly, even though `GeminiHttpScheduleClient` already
      // filters — a test-double client (or a future alternate implementation) might not.
      const staffIds = new Set(staff.map((s) => s.id));
      const valid = suggestions.filter(
        (s) => staffIds.has(s.staffId) && !Number.isNaN(new Date(s.startTime).getTime()) && !Number.isNaN(new Date(s.endTime).getTime()),
      );
      if (valid.length === 0) return;

      const created = await this.prisma.$transaction(
        valid.map((s) =>
          this.prisma.shift.create({
            data: {
              restaurantId: data.restaurantId,
              companyId: data.companyId,
              staffId: s.staffId,
              startTime: new Date(s.startTime),
              endTime: new Date(s.endTime),
              source: 'AI_GENERATED',
              draftBatchId: data.draftBatchId,
              publishedAt: null,
            },
          }),
        ),
      );

      await this.auditLogService.record({
        companyId: data.companyId,
        restaurantId: data.restaurantId,
        actorUserId: data.requestedByUserId,
        action: 'shift.ai_batch_generated',
        entityType: 'Shift',
        entityId: data.draftBatchId,
        metadata: { shiftIds: created.map((s) => s.id), count: created.length, weekStartDate: data.weekStartDate },
      });
      // TDD §10's `schedule.ai_job.completed` real-time emission is NOT wired here —
      // `RealtimeModule` has no gateway built yet (still an empty scaffold), same gap
      // `AbandonedShiftProcessor` already flagged for its own §10 events. The AuditLog row
      // above is the durable record; wiring the socket emission is follow-up once `realtime`
      // exists.
    });
  }
}
