import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AiScheduleHandlers, AiScheduleJobData } from '@shift-tracker/queue';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { REALTIME_EVENTS, type ScheduleAiJobCompletedPayload } from '../realtime/realtime.events';
import { GEMINI_SCHEDULE_CLIENT, GeminiScheduleClient } from './gemini-schedule-client';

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
 * Business-logic implementation of `AiScheduleHandlers`, injected into `AiScheduleProcessor`
 * (from `@shift-tracker/queue`) via `AI_SCHEDULE_HANDLERS` in `SchedulesAiModule`.
 *
 * `runGenerate` is public so tests can invoke it directly and deterministically, same reasoning
 * as `AbandonedShiftHandler`.
 */
@Injectable()
export class AiScheduleHandler implements AiScheduleHandlers {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
    @Inject(GEMINI_SCHEDULE_CLIENT) private readonly geminiClient: GeminiScheduleClient,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * TDD §10 — `schedule.ai_job.completed` fires "when the BullMQ AI job finishes," regardless
   * of how many (if any) shifts it produced — the frontend's "generating..." UI is waiting on
   * job completion itself, not specifically a nonzero result, so every `runGenerate` return
   * path below fires this exactly once.
   */
  private emitJobCompleted(payload: ScheduleAiJobCompletedPayload): void {
    this.eventEmitter.emit(REALTIME_EVENTS.SCHEDULE_AI_JOB_COMPLETED, payload);
  }

  /**
   * TDD §11 — calls Gemini, parses the response into a batch of draft `Shift` rows
   * (`source: AI_GENERATED`, `draftBatchId`, `publishedAt: null`) in one transaction: "a failure
   * never partially writes shifts." Runs inside `runWithTenantContext` (like
   * `AbandonedShiftHandler`) since `Shift`/`Staff`/`Restaurant` are tenant-scoped models and
   * this job has no HTTP request/`TenantGuard` to establish that context.
   */
  async runGenerate(data: AiScheduleJobData): Promise<void> {
    await runWithTenantContext({ companyId: data.companyId }, async () => {
      const restaurant = await this.prisma.restaurant.findUnique({ where: { id: data.restaurantId } });
      if (!restaurant || restaurant.isDeleted) {
        // Restaurant was deleted between enqueue and processing — nothing left to generate for.
        this.emitJobCompleted({ restaurantId: data.restaurantId, jobId: data.draftBatchId, shiftCount: 0 });
        return;
      }

      const staff = await this.prisma.staff.findMany({
        where: { id: { in: data.constraints.staffIds }, restaurantId: data.restaurantId, isDeleted: false },
      });
      if (staff.length === 0) {
        this.emitJobCompleted({ restaurantId: data.restaurantId, jobId: data.draftBatchId, shiftCount: 0 });
        return;
      }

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
      if (valid.length === 0) {
        this.emitJobCompleted({ restaurantId: data.restaurantId, jobId: data.draftBatchId, shiftCount: 0 });
        return;
      }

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
      this.emitJobCompleted({ restaurantId: data.restaurantId, jobId: data.draftBatchId, shiftCount: created.length });
    });
  }
}
