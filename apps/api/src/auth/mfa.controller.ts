import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  DisableMfaRequestDto,
  EnrollMfaResponseDto,
  VerifyMfaRequestDto,
  VerifyMfaResponseDto,
} from '@shift-tracker/types';
import { CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { JwtAuthGuard } from './jwt-auth.guard';
import { MfaService } from './mfa.service';
import { PrismaService } from '../common/prisma/prisma.service';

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
  ) {}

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
    const result = await this.mfaService.confirmEnrollment(user.userId, body.code);
    return plainToInstance(VerifyMfaResponseDto, result, { excludeExtraneousValues: true });
  }

  @Post('disable')
  @HttpCode(HttpStatus.OK)
  async disable(@Body() body: DisableMfaRequestDto, @CurrentUser() user: AuthenticatedUser): Promise<{ status: string }> {
    await this.mfaService.disable(user.userId, body.password, body.code);
    return { status: 'ok' };
  }
}
