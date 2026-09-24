import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

/**
 * INFRASTRUCTURE_FDD §12 / TDD §16 (2026-09-24 revision note): production worker-process
 * entrypoint. Boots the same `AppModule` — same providers/processors — as `main.ts`, but as a
 * Nest *application context* (no HTTP listener, no Express/Socket.io wiring), so this process
 * only ever does BullMQ job processing. Split out because a slow job (e.g. the Gemini call in
 * `AiScheduleProcessor`) must never be able to starve HTTP request capacity on the `web`
 * process; in dev, `WORKER_MODE` defaults to `all` and a single `main.ts` process still does
 * both, so this entrypoint is production-only plumbing, not a dev-workflow change.
 *
 * `WORKER_MODE` itself is read inside `BaseQueueService.onModuleInit()`
 * (`packages/queue/src/base-queue.service.ts`), not here — this file's only job is to avoid
 * standing up the HTTP/WebSocket surface at all when running as a dedicated worker process.
 * Running this entrypoint with `WORKER_MODE=web` would be a misconfiguration (no Worker would
 * ever be constructed, so nothing would process jobs) — the ECS compute template (future work,
 * not built here) is expected to always pair this entrypoint with `WORKER_MODE=worker`.
 */
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, { bufferLogs: true });
  const logger = app.get(Logger);
  app.useLogger(logger);
  logger.log(`Worker process started (WORKER_MODE=${process.env.WORKER_MODE ?? 'all'})`);
}

bootstrap().catch((err) => {
  console.error('Worker bootstrap failed:', err);
  process.exit(1);
});
