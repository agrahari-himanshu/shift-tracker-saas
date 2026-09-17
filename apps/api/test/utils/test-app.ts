import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { REDIS_CLIENT } from '@shift-tracker/cache';
import { resetDb } from './reset-db';

/**
 * `overrideModuleBuilder` lets a spec swap a real provider (e.g. `GEMINI_SCHEDULE_CLIENT`,
 * which otherwise requires a live `GEMINI_API_KEY`/network access) for a deterministic test
 * double via Nest's `TestingModuleBuilder.overrideProvider(...)`, mirroring the test-double
 * pattern this repo already uses for `PLAN_CONTEXT_RESOLVER` at the unit level — optional and
 * a no-op by default so every existing spec is unaffected.
 */
export async function createTestApp(
  overrideModuleBuilder?: (builder: TestingModuleBuilder) => TestingModuleBuilder,
): Promise<INestApplication> {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (overrideModuleBuilder) {
    builder = overrideModuleBuilder(builder);
  }
  const moduleRef = await builder.compile();
  // `rawBody: true` — see `main.ts`'s identical option: `billing-webhooks.e2e-spec.ts` needs
  // `req.rawBody` for real signature verification, same as production.
  const app = moduleRef.createNestApplication({ rawBody: true });
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  // Bind an ephemeral port so specs that need a real socket address (e.g. Socket.io e2e
  // specs calling app.getHttpServer().address()) get a non-null result. Supertest-based
  // specs are unaffected — they drive the underlying http.Server directly regardless of
  // whether listen() was called.
  await app.listen(0);
  return app;
}

export async function resetTestDb(app: INestApplication): Promise<void> {
  const prisma = app.get(PrismaService);
  await resetDb(prisma);
  // Rate-limit counters (throttle:login:<email>, throttle:password-reset:<email>, ...) persist
  // in Redis across test runs otherwise — a re-run against the same fixture emails would
  // otherwise inherit a previous run's counts and spuriously 429.
  const redis = app.get(REDIS_CLIENT) as import('ioredis').Redis;
  await redis.flushdb();
}
