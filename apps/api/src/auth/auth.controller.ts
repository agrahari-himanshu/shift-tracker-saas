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
    // TDD §6/§12 — per-account, not per-IP; caps FAILED attempts (Owner/Manager/Platform Admin
    // accounts carry no MFA). A bucket already at the limit blocks further attempts outright.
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
