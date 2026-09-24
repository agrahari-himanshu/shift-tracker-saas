import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, JobsOptions, Queue, Worker } from 'bullmq';

/**
 * Reusable BullMQ Queue+Worker lifecycle boilerplate, extracted from four ad hoc processors in
 * `apps/api` (timelogs, notifications, billing, schedules-ai) that each independently
 * constructed/tore down their own `Queue`/`Worker` pair and read `REDIS_URL` via
 * `ConfigService` themselves.
 *
 * Deliberately a plain abstract class, NOT a full NestJS dynamic module wrapper — the four
 * processors this replaces are registered as ordinary providers in their owning feature module
 * today (not via a `forRoot()`/`register()` dynamic module), so this base class mirrors that
 * shape rather than introducing a new registration pattern.
 *
 * One `Queue` + one `Worker` per instance — this base class does NOT provision a queue-per-job-
 * type model. A queue that serves multiple job types (e.g. a shared housekeeping queue running
 * an alert scan, an auto-close sweep, and a draft-cleanup job, or a webhook-processing queue
 * that also runs a periodic scan) still gets exactly one `Worker` here; `processJob(job)` is
 * where a subclass dispatches on `job.name` to however many handlers it needs. Provisioning a
 * second queue/Worker for a related job type on the same domain is the "infrastructure
 * proliferation" pattern this base class exists to make easy to avoid, not to quietly regress
 * back to — do not add a second `BaseQueueService` subclass as a workaround for a single
 * logical queue that needs more than one job type.
 */
export abstract class BaseQueueService<TJobData = unknown> implements OnModuleInit, OnModuleDestroy {
  protected queue?: Queue<TJobData>;
  protected worker?: Worker<TJobData>;

  constructor(
    private readonly config: ConfigService,
    private readonly queueName: string,
  ) {}

  onModuleInit(): void {
    const connection = { url: this.config.get<string>('REDIS_URL', 'redis://localhost:6379') };
    // Producer side (`Queue`) is always constructed regardless of `WORKER_MODE` — even a
    // `web`-mode process still needs to be able to enqueue jobs (e.g. a controller kicking off
    // an AI-schedule generation job); only the consumer side (`Worker`) is mode-gated.
    this.queue = new Queue<TJobData>(this.queueName, { connection });

    // INFRASTRUCTURE_FDD §12 / TDD §16 (2026-09-24 revision): in production, HTTP (`web`) and
    // job-processing (`worker`) run as separate ECS services so a slow job (e.g. a Gemini call)
    // can't starve HTTP request capacity. `WORKER_MODE` defaults to `all` (today's in-process
    // behavior, unchanged for local dev) — a `web`-mode process must not construct a `Worker`
    // at all, since a Worker actively polls Redis and runs job handlers in-process.
    const workerMode = this.config.get<string>('WORKER_MODE', 'all');
    if (workerMode === 'web') {
      return;
    }

    this.worker = new Worker<TJobData>(this.queueName, (job) => this.processJob(job), { connection });
    this.worker.on('failed', (job, err) => this.onJobFailed(job, err));
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }

  /**
   * The single Worker's job-dispatch entrypoint. Implementations serving more than one job
   * type on this queue switch on `job.name` here — see this class's doc comment for why that
   * must stay one Worker rather than becoming a second queue.
   */
  protected abstract processJob(job: Job<TJobData>): Promise<void>;

  /**
   * Called on every failed attempt — BullMQ's Worker `'failed'` event fires once per failed
   * attempt, not only on the terminal one. No-op by default; override to log and/or react (e.g.
   * only once all attempts are exhausted, via `job.attemptsMade >= (job.opts.attempts ?? 1)`).
   */
  protected onJobFailed(_job: Job<TJobData> | undefined, _err: Error): void {
    // Intentionally empty — subclasses decide their own logging/side effects.
  }

  /**
   * Thin passthrough to the underlying `Queue#add`, deliberately generic over `opts` (repeat,
   * jobId, attempts, backoff, etc.) so per-queue scheduling choices stay in the subclass rather
   * than being standardized away here.
   */
  protected async add(name: string, data: TJobData, opts?: JobsOptions): Promise<Job<TJobData> | undefined> {
    // `Queue#add`'s generic signature ties `name` to a per-job-name-literal data/result type
    // (BullMQ's `ExtractNameType`/`ExtractDataType` conditional types) — this base class is
    // intentionally generic over a single `TJobData` shared across every job name on the
    // queue (the "one Worker, dispatch on job.name" model), which that per-name inference
    // can't express, hence the cast.
    return (this.queue as unknown as { add: (name: string, data: TJobData, opts?: JobsOptions) => Promise<Job<TJobData> | undefined> })
      ?.add(name, data, opts);
  }
}
