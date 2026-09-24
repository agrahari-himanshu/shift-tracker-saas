import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  DisableMfaRequestDto,
  EnrollMfaResponseDto,
  MfaStatusResponseDto,
  VerifyMfaRequestDto,
  VerifyMfaResponseDto,
} from '@shift-tracker/types';
import { CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { RateLimiterService, RateLimitExceededException } from '@shift-tracker/rate-limiter';
import { JwtAuthGuard } from './jwt-auth.guard';
import { MfaService } from './mfa.service';
import { PrismaService } from '../common/prisma/prisma.service';

// TDD §12's `throttle:<name>:<scope>` precedent (login/PIN/enrollment/invites) — both endpoints
// accept a guessable 6-digit TOTP code (`disable` also accepts a recovery code) from an
// *already-authenticated* session, so the brute-force surface is real even though the caller
// already holds a valid access token. Scoped by `userId` (from the JWT, never client input).
const MFA_VERIFY_LIMIT = 10;
const MFA_VERIFY_WINDOW_SECONDS = 15 * 60;
const MFA_DISABLE_LIMIT = 10;
const MFA_DISABLE_WINDOW_SECONDS = 15 * 60;

/**
 * TDD §6.8 (implements FDD §7.1) — `POST /auth/mfa/enroll|verify|disable`. Authenticated
 * (`JwtAuthGuard` only) — deliberately NOT gated by `TenantGuard`/`RolesGuard`: MFA is a
 * session-establishment concern layered under every account type this app has (Owner,
 * Manager, Platform Admin), orthogonal to RBAC (TDD §6.8's own closing note). A `PLATFORM_ADMIN`
 * JWT carries no `companyId` at all, so `TenantGuard` would reject it outright — exactly the
 * "no ad hoc entitlement/role check bolted on where the design says orthogonal" mistake this
 * controller must not make.
 *
 * `POST /auth/mfa/challenge` (the second step of login) lives on `AuthController` instead —
 * it is authenticated by the `mfaChallengeToken` itself, not a JWT bearer session, so it has
 * no business behind `JwtAuthGuard` here.
 */
@ApiTags('auth')
@ApiBearerAuth('access-token')
@Controller('auth/mfa')
@UseGuards(JwtAuthGuard)
export class MfaController {
  constructor(
    private readonly mfaService: MfaService,
    private readonly prisma: PrismaService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /**
   * `GET /auth/mfa/status` — lets the client discover whether MFA is enabled for the current
   * session's account after a fresh page load/session restore (frontend-engineer's gap: there
   * was no way to learn this without a cached login/refresh response). `enabled` is exactly
   * `UserMfa.enabledAt !== null` — no new state, just exposing an existing field. Read-only, so
   * no rate limiting needed (nothing here is a brute-forceable secret check).
   */
  @Get('status')
  async status(@CurrentUser() user: AuthenticatedUser): Promise<MfaStatusResponseDto> {
    const enabled = await this.mfaService.isEnabled(user.userId);
    return plainToInstance(MfaStatusResponseDto, { enabled }, { excludeExtraneousValues: true });
  }

  @Post('enroll')
  @HttpCode(HttpStatus.OK)
  async enroll(@CurrentUser() user: AuthenticatedUser): Promise<EnrollMfaResponseDto> {
    const account = await this.prisma.user.findUniqueOrThrow({ where: { id: user.userId } });
    const result = await this.mfaService.enroll(user.userId, account.email);
    return plainToInstance(EnrollMfaResponseDto, result, { excludeExtraneousValues: true });
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verify(@Body() body: VerifyMfaRequestDto, @CurrentUser() user: AuthenticatedUser): Promise<VerifyMfaResponseDto> {
    if (await this.rateLimiter.isExceeded('mfa-verify', user.userId, MFA_VERIFY_LIMIT)) {
      throw new RateLimitExceededException();
    }

    let result;
    try {
      result = await this.mfaService.confirmEnrollment(user.userId, body.code);
    } catch (err) {
      await this.rateLimiter.recordOccurrence('mfa-verify', user.userId, MFA_VERIFY_WINDOW_SECONDS);
      throw err;
    }
    return plainToInstance(VerifyMfaResponseDto, result, { excludeExtraneousValues: true });
  }

  @Post('disable')
  @HttpCode(HttpStatus.OK)
  async disable(@Body() body: DisableMfaRequestDto, @CurrentUser() user: AuthenticatedUser): Promise<{ status: string }> {
    if (await this.rateLimiter.isExceeded('mfa-disable', user.userId, MFA_DISABLE_LIMIT)) {
      throw new RateLimitExceededException();
    }

    try {
      await this.mfaService.disable(user.userId, body.password, body.code);
    } catch (err) {
      await this.rateLimiter.recordOccurrence('mfa-disable', user.userId, MFA_DISABLE_WINDOW_SECONDS);
      throw err;
    }
    return { status: 'ok' };
  }
}
