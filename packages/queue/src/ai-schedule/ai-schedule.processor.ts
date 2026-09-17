import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { BaseQueueService } from '../base-queue.service';
import {
  AI_SCHEDULE_QUEUE,
  GENERATE_JOB_NAME,
  AiScheduleJobData,
  SCHEDULE_AI_JOB_FAILED,
  ScheduleAiJobFailedPayload,
} from './ai-schedule.queue';
import { AI_SCHEDULE_HANDLERS, AiScheduleHandlers } from './ai-schedule.handlers';

/**
 * TDD §11 (AI Schedule Generation Pipeline) / §12. Extends `BaseQueueService`, same as
 * `AbandonedShiftProcessor`, and owns only one queue/job:
 *
 *  - `ai-schedule` (`bull:ai-schedule:*`): one-shot `generate` jobs enqueued per
 *    `POST /restaurants/:id/schedules/ai-generate` call.
 *
 * This class owns only BullMQ Queue/Worker mechanics (registration, dispatch-by-job-name,
 * `enqueueGenerate`, and the retry-exhaustion failure emit) — the actual Gemini call/draft-
 * `Shift` write logic (`runGenerate`) is domain logic delegated to the injected
 * `AiScheduleHandlers`, whose concrete implementation (`AiScheduleHandler`) lives in
 * `apps/api`.
 *
 * `onJobFailed`'s retry-exhaustion check stays on this class (rather than moving to the
 * handler along with the rest of `runGenerate`) because it reads the BullMQ `Job` object's
 * `attemptsMade`/`opts.attempts` — that's queue/BullMQ-lifecycle-specific, not domain logic.
 * `emitJobCompleted` (unlike `emitJobFailed`) fires unconditionally on every `runGenerate`
 * return path from inside `runGenerate` itself, so that emit correctly lives in the handler,
 * not here.
 */
@Injectable()
export class AiScheduleProcessor extends BaseQueueService<AiScheduleJobData> {
  constructor(
    config: ConfigService,
    private readonly logger: PinoLogger,
    private readonly eventEmitter: EventEmitter2,
    @Inject(AI_SCHEDULE_HANDLERS) private readonly handlers: AiScheduleHandlers,
  ) {
    super(config, AI_SCHEDULE_QUEUE);
    this.logger.setContext('AiScheduleProcessor');
  }

  protected async processJob(job: Job<AiScheduleJobData>): Promise<void> {
    if (job.name === GENERATE_JOB_NAME) {
      await this.handlers.runGenerate(job.data);
    }
  }

  protected onJobFailed(job: Job<AiScheduleJobData> | undefined, err: Error): void {
    // TDD §12's BullMQ failure-mode rule: a queue failure delays this job, never fails an
    // HTTP request — `POST /restaurants/:id/schedules/ai-generate` already returned `{jobId}`
    // before this runs. BullMQ's own `attempts`/`backoff` (set at enqueue time, §11) retries.
    this.logger.error({ err, jobId: job?.id }, 'ai-schedule generate job failed');

    // BullMQ's Worker `'failed'` event fires on EVERY failed attempt, not only the final one
    // — `Job#moveToFailed` emits it whether or not the job is about to be retried (it only
    // decides retry-vs-terminal internally, then still emits `'failed'` either way). By the
    // time this listener runs, `job.attemptsMade` has already been incremented to reflect the
    // attempt that just failed, so `job.attemptsMade >= job.opts.attempts` is exactly "this was
    // the last configured attempt (3, per TDD §11) and BullMQ will not retry it again" — as
    // opposed to "attempt N of 3 failed, a retry is still coming," which must NOT fire this
    // event (would spam `schedule.ai_job.failed` once per retry rather than once per job).
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      const payload: ScheduleAiJobFailedPayload = { restaurantId: job.data.restaurantId, jobId: job.data.draftBatchId };
      this.eventEmitter.emit(SCHEDULE_AI_JOB_FAILED, payload);
    }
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
    await this.add(GENERATE_JOB_NAME, data, {
      jobId: data.draftBatchId,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
    });
  }
}
