import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { Logger } from 'nestjs-pino';
import { REDIS_CLIENT } from '@shift-tracker/cache';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './realtime/redis-io.adapter';
import { DEV_CORS_ORIGINS } from './common/config/cors';

async function bootstrap() {
  // `rawBody: true` — BILLING_FDD §6/§11 (Phase B2): webhook signature verification
  // (`PaymentProviderAdapter.verifyWebhookSignature`) needs the exact bytes Stripe/Razorpay
  // signed, not Nest's default JSON-parsed-then-reserialized body — re-serializing would
  // change whitespace/key order and break the HMAC check. Nest exposes the original bytes as
  // `req.rawBody` (a `Buffer`) on every request once this is enabled; `BillingWebhooksController`
  // is the only consumer.
  const app = await NestFactory.create(AppModule, { bufferLogs: true, rawBody: true });
  app.useLogger(app.get(Logger)); // nestjs-pino replaces Nest's default logger (TDD §14.1)

  app.use(cookieParser());

  // TDD §10/§12 — Socket.io's Redis adapter, wired onto this app's existing Redis connection
  // (see `RedisIoAdapter`'s doc comment) so `RealtimeGateway` emissions reach every socket
  // regardless of which Nest instance holds the originating WebSocket connection.
  const redisIoAdapter = new RedisIoAdapter(app, app.get(REDIS_CLIENT));
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  // Enable validation with strict rules (whitelist and forbid non-whitelisted).
  // forbidNonWhitelisted matters specifically here: a client sending `companyId` in a
  // request body must be rejected, not silently dropped (TDD §13.1).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Enable CORS for development
  if (process.env.NODE_ENV !== 'production') {
    app.enableCors({
      origin: DEV_CORS_ORIGINS,
      credentials: true,
    });
  }

  // Setup Swagger documentation
  const config = new DocumentBuilder()
    .setTitle(process.env.SWAGGER_TITLE || 'Shift Tracker API')
    .setDescription(process.env.SWAGGER_DESCRIPTION || 'Shift Tracker SaaS Backend API')
    .setVersion(process.env.SWAGGER_VERSION || '1.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'access-token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  const host = process.env.HOST || '0.0.0.0';

  // INFRASTRUCTURE_FDD §12 / TDD §16 (2026-09-24 revision note): `WORKER_MODE` (`web` | `worker`
  // | `all`, default `all`) is read by `BaseQueueService.onModuleInit()`
  // (`packages/queue/src/base-queue.service.ts`), which skips constructing a BullMQ `Worker`
  // when it's `web` — this process still always exposes HTTP regardless of the value, so this
  // is purely informational logging here, not a branch on the HTTP listener itself.
  const workerMode = process.env.WORKER_MODE ?? 'all';

  await app.listen(port, host, () => {
    console.log(`Application is running on http://${host}:${port} (WORKER_MODE=${workerMode})`);
    console.log(`Swagger documentation available at http://${host}:${port}/api/docs`);
  });
}

bootstrap().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
