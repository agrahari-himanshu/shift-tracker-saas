import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ClientErrorReportDto } from '@shift-tracker/types';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { ObservabilityService } from './observability.service';

/**
 * ObservabilityController — `POST /client-errors` (TDD §14, resolves
 * `FRONTEND_TECHNICAL_DESIGN.md` §10's "Sentry vs. logging-proxy" open item, 2026-09-24).
 *
 * Deliberately unguarded — no `JwtAuthGuard`/`TenantGuard`/`RolesGuard` — since a frontend error
 * can happen before a user is authenticated at all (e.g. a login-page render crash). There is no
 * resolved `companyId` from a JWT here, so this route is intentionally excluded from
 * `TENANT_SCOPED_MODELS`-style enforcement: any `companyId` in the body is untrusted, log-only
 * context supplied by the client, never used for scoping/authorization/queries (same rule as
 * `POST /devices/redeem`'s device-secret body, TDD §9).
 *
 * Rate-limited via the same `RateLimiterService`/`throttle:<name>:<scope>` pattern used by every
 * other abuse-prone endpoint in TDD §12 (PIN identify, enrollment redemption, AI generation,
 * invites). Scoped by IP, combined with `companyId` when the client supplied one, so one noisy
 * tenant's frontend bug can't exhaust another caller's bucket. 20 reports/60s per scope is this
 * implementation's documented default (same "flagged as a product-owner-confirmable choice"
 * caveat as `devices.controller.ts`'s `enroll` limit) — generous enough for a burst of errors
 * from one bad deploy without being a usable abuse vector.
 */
@ApiTags('observability')
@Controller('client-errors')
export class ObservabilityController {
  constructor(
    private readonly observabilityService: ObservabilityService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async reportClientError(@Body() body: ClientErrorReportDto, @Req() req: Request): Promise<void> {
    const ip = req.ip ?? 'unknown';
    const scope = body.companyId ? `${body.companyId}:${ip}` : ip;
    await this.rateLimiter.assertWithinLimit('client-errors', scope, 20, 60);

    this.observabilityService.reportClientError(body);
  }
}
