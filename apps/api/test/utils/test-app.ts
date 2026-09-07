import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { REDIS_CLIENT } from '../../src/common/redis/redis.module';
import { resetDb } from './reset-db';

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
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
