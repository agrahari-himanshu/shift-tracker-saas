import { Body, Controller, Get, Param, Put, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { SetFeatureFlagRequestDto, EffectiveFeatureFlagResponseDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlatformAdminGuard } from '../platform-admin/platform-admin.guard';
import { FeatureFlagService } from './feature-flag.service';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { tenantContextStorage } from '../common/tenant/tenant-context';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';

/**
 * TDD §5/§7.2/§7.4 — `PUT` here is the ONLY write path anywhere for `CompanyFeatureFlag`
 * (FDD §5). `PLATFORM_ADMIN`-only; not reachable from `web-admin`'s router at all.
 */
@ApiTags('platform-admin', 'feature-flags')
@ApiBearerAuth('access-token')
@Controller('platform/companies/:id/feature-flags')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@UseInterceptors(AuditLogInterceptor)
export class FeatureFlagsController {
  constructor(private readonly featureFlagService: FeatureFlagService) {}

  @Get()
  async getEffectiveFlags(@Param('id') companyId: string): Promise<EffectiveFeatureFlagResponseDto[]> {
    const flags = await tenantContextStorage.run({ companyId }, () =>
      this.featureFlagService.getEffectiveFlags(companyId),
    );
    return flags.map((f) => plainToInstance(EffectiveFeatureFlagResponseDto, f, { excludeExtraneousValues: true }));
  }

  @Put(':key')
  @Audit({ action: 'feature_flag.updated', entityType: 'CompanyFeatureFlag', entityIdFrom: 'param', entityIdParam: 'key' })
  async setOverride(
    @Param('id') companyId: string,
    @Param('key') key: string,
    @Body() body: SetFeatureFlagRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await tenantContextStorage.run({ companyId }, () =>
      this.featureFlagService.setOverride(companyId, key, body.enabled, user.userId),
    );
    return { id: `${companyId}:${key}`, key, enabled: body.enabled };
  }
}
