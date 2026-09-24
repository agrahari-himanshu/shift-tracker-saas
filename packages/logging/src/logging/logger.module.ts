import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';

/**
 * TDD §14 — nestjs-pino replaces Nest's default console logger, JSON to stdout, shipped to
 * CloudWatch via the ECS `awslogs` log driver (no app-side AWS integration). The redact list
 * covers every secret-bearing field named across this design (password, pin, *Hash fields;
 * extended in BILLING_FDD §11 (Phase B0) to cover provider API keys/webhook signing secrets).
 */
@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL', 'info'),
          base: { service: 'api', env: config.get('NODE_ENV') },
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.body.password',
              'req.body.newPassword',
              'req.body.pin',
              '*.password',
              '*.passwordHash',
              '*.pinHash',
              '*.secretHash',
              '*.tokenHash',
              // BILLING_FDD §11 (Phase B0): provider API keys/webhook signing secrets must
              // never appear in structured logs, however they end up on a logged object.
              '*.apiKey',
              '*.secretKey',
              '*.webhookSecret',
              '*.signingSecret',
              // TDD §6.8 (implements FDD §7.1) — MFA. `secretEncrypted` is genuinely encrypted
              // at rest (AES-256-GCM), but the ciphertext plus the caller-supplied TOTP/recovery
              // code in a request body are still secret-bearing values that must never reach
              // structured logs, however they end up on a logged object.
              'req.body.code',
              'req.body.mfaChallengeToken',
              '*.secretEncrypted',
              '*.codeHash',
              '*.mfaChallengeToken',
              '*.recoveryCodes',
            ],
            censor: '[redacted]',
          },
          genReqId: (req: { headers: Record<string, unknown> }) =>
            (req.headers['x-request-id'] as string) ?? randomUUID(),
          transport:
            config.get('NODE_ENV') === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
        },
      }),
      inject: [ConfigService],
    }),
  ],
  exports: [PinoLoggerModule],
})
export class LoggerModule {}
