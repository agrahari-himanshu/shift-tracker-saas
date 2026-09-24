import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  ListCompaniesQueryDto,
  ListPlatformAuditLogQueryDto,
  PaginatedAuditLogResponseDto,
  PaginatedPlatformCompaniesResponseDto,
  PlatformCompanyResponseDto,
  UpdatePaymentProviderDto,
  SetEnterpriseSubscriptionRequestDto,
  EnterpriseSubscriptionResponseDto,
} from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlatformAdminGuard } from './platform-admin.guard';
import { PlatformAdminService } from './platform-admin.service';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';

@ApiTags('platform-admin')
@ApiBearerAuth('access-token')
@Controller('platform/companies')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@UseInterceptors(AuditLogInterceptor)
export class PlatformAdminController {
  constructor(private readonly platformAdminService: PlatformAdminService) {}

  @Get()
  async list(@Query() query: ListCompaniesQueryDto): Promise<PaginatedPlatformCompaniesResponseDto> {
    const result = await this.platformAdminService.listCompanies(query.status, query.page ?? 1, query.pageSize ?? 20);
    return plainToInstance(PaginatedPlatformCompaniesResponseDto, result, { excludeExtraneousValues: true });
  }

  @Get(':id')
  async getCompany(@Param('id') id: string): Promise<PlatformCompanyResponseDto> {
    const company = await this.platformAdminService.getCompany(id);
    return plainToInstance(PlatformCompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  @Post(':id/suspend')
  @Audit({ action: 'company.suspended', entityType: 'Company' })
  async suspend(@Param('id') id: string): Promise<PlatformCompanyResponseDto> {
    const company = await this.platformAdminService.suspend(id);
    return plainToInstance(PlatformCompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  @Post(':id/reinstate')
  @Audit({ action: 'company.reinstated', entityType: 'Company' })
  async reinstate(@Param('id') id: string): Promise<PlatformCompanyResponseDto> {
    const company = await this.platformAdminService.reinstate(id);
    return plainToInstance(PlatformCompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  @Patch(':id/payment-provider')
  @Audit({ action: 'company.payment_provider_updated', entityType: 'Company' })
  async updatePaymentProvider(
    @Param('id') id: string,
    @Body() body: UpdatePaymentProviderDto,
  ): Promise<PlatformCompanyResponseDto> {
    const company = await this.platformAdminService.updatePaymentProvider(id, body.paymentProvider);
    return plainToInstance(PlatformCompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  /**
   * `POST /platform/companies/:id/enterprise-subscription` — BILLING_FDD §2/§14 (2026-09-24
   * revision, product decision C6). Platform-Admin-only path to attach/update a negotiated
   * Enterprise price for a company via a manually-managed `Subscription` with no live
   * `PaymentProviderAdapter`/webhook link. Audited: this is a manual override of the normal
   * billing flow with a real human actor (the platform admin), the same precedent already set
   * by `updatePaymentProvider`/`company.payment_provider_updated` above — never left unaudited
   * just because it mutates `Subscription` instead of `Company`.
   */
  @Post(':id/enterprise-subscription')
  @Audit({ action: 'company.enterprise_subscription_set', entityType: 'Subscription', entityIdFrom: 'response' })
  async setEnterpriseSubscription(
    @Param('id') id: string,
    @Body() body: SetEnterpriseSubscriptionRequestDto,
  ): Promise<EnterpriseSubscriptionResponseDto> {
    const subscription = await this.platformAdminService.setEnterpriseSubscription(id, body.negotiatedPriceAmount);
    return plainToInstance(EnterpriseSubscriptionResponseDto, subscription, { excludeExtraneousValues: true });
  }
}

/**
 * `GET /platform/audit-log` — cross-tenant, platform-admin-only exception (TDD §4.1/§13.3).
 * A separate controller (rather than a method on `PlatformAdminController`) purely because that
 * controller's `@Controller('platform/companies')` prefix would otherwise force this route under
 * `/platform/companies/audit-log`; same guard/interceptor pattern, same `PlatformAdminService`.
 */
@ApiTags('platform-admin')
@ApiBearerAuth('access-token')
@Controller('platform/audit-log')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@UseInterceptors(AuditLogInterceptor)
export class PlatformAuditLogController {
  constructor(private readonly platformAdminService: PlatformAdminService) {}

  /**
   * No `companyId`/`restaurantId` scoping — this IS the platform-admin cross-tenant exception
   * (TDD §4.1). `companyId`/`entityType` are optional filters, reusing the same
   * `AuditLogService`-backed query/pagination shape as `CompaniesController.listAuditLog`
   * (`GET /companies/:id/audit-log`) rather than inventing new query logic.
   */
  @Get()
  async list(@Query() query: ListPlatformAuditLogQueryDto): Promise<PaginatedAuditLogResponseDto> {
    const result = await this.platformAdminService.listAuditLog(
      { companyId: query.companyId, entityType: query.entityType },
      query.page ?? 1,
      query.pageSize ?? 20,
    );
    return plainToInstance(PaginatedAuditLogResponseDto, result, { excludeExtraneousValues: true });
  }
}
