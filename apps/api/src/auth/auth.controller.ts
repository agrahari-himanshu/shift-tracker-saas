import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import type { Request, Response } from 'express';
import {
  SignupRequestDto,
  LoginRequestDto,
  VerifyEmailRequestDto,
  ForgotPasswordRequestDto,
  ResetPasswordRequestDto,
  ResendVerificationRequestDto,
  MfaChallengeRequestDto,
} from '@shift-tracker/types';
import { AuthService } from './auth.service';
import { AuthTokensResponseDto } from './dto/auth-tokens-response.dto';
import { RateLimiterService, RateLimitExceededException } from '@shift-tracker/rate-limiter';

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: REFRESH_TOKEN_TTL_MS,
    path: '/auth',
  });
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  @Post('signup')
  async signup(@Body() body: SignupRequestDto, @Res({ passthrough: true }) res: Response): Promise<AuthTokensResponseDto> {
    const result = await this.authService.signup(body.email, body.password, body.companyName);
    setRefreshCookie(res, result.refreshToken);
    return plainToInstance(AuthTokensResponseDto, {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
      memberships: result.memberships,
      restaurantAssignments: result.restaurantAssignments,
    });
  }

  @Post('login')
  async login(@Body() body: LoginRequestDto, @Res({ passthrough: true }) res: Response): Promise<AuthTokensResponseDto> {
    // TDD §6/§12 — per-account, not per-IP; caps FAILED attempts. Note: this cap protects the
    // password factor specifically — an MFA-enabled account's *second* factor is separately
    // rate-limited on `POST /auth/mfa/challenge` (TDD §6.8/§12).
    const LOGIN_LIMIT = 10;
    const LOGIN_WINDOW_SECONDS = 15 * 60;
    if (await this.rateLimiter.isExceeded('login', body.email, LOGIN_LIMIT)) {
      throw new RateLimitExceededException();
    }

    let result;
    try {
      result = await this.authService.login(body.email, body.password);
    } catch (err) {
      await this.rateLimiter.recordOccurrence('login', body.email, LOGIN_WINDOW_SECONDS);
      throw err;
    }

    // TDD §6.8 — MFA enabled: no refresh-token cookie, no session tokens. `result` here is
    // `{ mfaRequired: true, mfaChallengeToken }`, not a full login result.
    if (result.mfaRequired) {
      return plainToInstance(AuthTokensResponseDto, {
        mfaRequired: true,
        mfaChallengeToken: result.mfaChallengeToken,
      });
    }

    setRefreshCookie(res, result.refreshToken);
    return plainToInstance(AuthTokensResponseDto, {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
      memberships: result.memberships,
      restaurantAssignments: result.restaurantAssignments,
    });
  }

  /**
   * `POST /auth/mfa/challenge` (TDD §6.8) — the second step of login, completing what
   * `POST /auth/login` started once it returned `mfaChallengeToken`. Authenticated by the
   * challenge token itself (verified inside `AuthService.completeMfaChallenge`), not a JWT
   * bearer session — no `JwtAuthGuard` here, there is no prior session to guard.
   *
   * Rate-limited per TDD §12's `throttle:<name>:<scope>` precedent (login/PIN/enrollment/
   * invites) — a TOTP/recovery code is a much smaller guessable space than a password, so this
   * endpoint is exactly the kind of brute-force surface that precedent exists to cover.
   * Scoped by the challenge token's resolved `userId` (`AuthService.resolveMfaChallengeUserId`),
   * NOT the `mfaChallengeToken` value itself — `login()` mints a fresh token on every
   * successful password login, so scoping by the token would let an attacker who already knows
   * the password just re-call `POST /auth/login` for a fresh, unthrottled bucket and keep
   * brute-forcing the second factor indefinitely. Scoping by `userId` makes the limit properly
   * account-scoped, the same way `throttle:login:<email>` is.
   */
  @Post('mfa/challenge')
  @HttpCode(HttpStatus.OK)
  async mfaChallenge(@Body() body: MfaChallengeRequestDto, @Res({ passthrough: true }) res: Response): Promise<AuthTokensResponseDto> {
    const MFA_CHALLENGE_LIMIT = 10;
    const MFA_CHALLENGE_WINDOW_SECONDS = 15 * 60;

    // Resolves + fully verifies the token (signature, expiry, purpose claim) without consuming
    // a second-factor attempt — an invalid/expired token surfaces the same generic 401 it
    // always did, just raised here instead of inside `completeMfaChallenge`.
    const userId = await this.authService.resolveMfaChallengeUserId(body.mfaChallengeToken);

    if (await this.rateLimiter.isExceeded('mfa-challenge', userId, MFA_CHALLENGE_LIMIT)) {
      throw new RateLimitExceededException();
    }

    let result;
    try {
      result = await this.authService.completeMfaChallenge(body.mfaChallengeToken, body.code);
    } catch (err) {
      await this.rateLimiter.recordOccurrence('mfa-challenge', userId, MFA_CHALLENGE_WINDOW_SECONDS);
      throw err;
    }

    setRefreshCookie(res, result.refreshToken);
    return plainToInstance(AuthTokensResponseDto, {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
      memberships: result.memberships,
      restaurantAssignments: result.restaurantAssignments,
    });
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthTokensResponseDto> {
    const raw = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!raw) {
      throw new UnauthorizedException('No refresh token supplied.');
    }
    const result = await this.authService.refresh(raw);
    setRefreshCookie(res, result.refreshToken);
    return plainToInstance(AuthTokensResponseDto, {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
      memberships: result.memberships,
      restaurantAssignments: result.restaurantAssignments,
    });
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() body: VerifyEmailRequestDto): Promise<{ status: string }> {
    await this.authService.verifyEmail(body.token);
    return { status: 'ok' };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() body: ForgotPasswordRequestDto): Promise<{ status: string }> {
    // TDD §6/§12 — always 200 regardless of whether the email exists.
    await this.rateLimiter.assertWithinLimit('password-reset', body.email, 5, 60 * 60);
    await this.authService.forgotPassword(body.email);
    return { status: 'ok' };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() body: ResetPasswordRequestDto): Promise<{ status: string }> {
    await this.authService.resetPassword(body.token, body.newPassword);
    return { status: 'ok' };
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(@Body() body: ResendVerificationRequestDto): Promise<{ status: string }> {
    // TDD §6/§12 — 5 attempts per 60*60 seconds, matching password-reset pattern
    await this.rateLimiter.assertWithinLimit('email-verification', body.email, 5, 60 * 60);
    await this.authService.resendVerificationEmail(body.email);
    return { status: 'ok' };
  }
}
