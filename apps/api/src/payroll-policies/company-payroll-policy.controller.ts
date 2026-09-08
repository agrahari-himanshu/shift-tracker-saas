import { Body, Controller, Get, NotFoundException, Param, Put, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { PayrollPolicyResponseDto, UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { PayrollPoliciesService } from './payroll-policies.service';

/**
 * CompanyPayrollPolicyController — TDD §5: `GET/PUT /companies/:id/payroll-policy`, `OWNER` only.
 * Mirrors `CompaniesController`'s `assertOwnCompany` pattern: `:id` must match the caller's
 * JWT-resolved `companyId` or this 404s (never 403) — cross-tenant access to an existing
 * resource is never disclosed (§4.3).
 */
@ApiTags('payroll-policies')
@ApiBearerAuth('access-token')
@Controller('companies/:id/payroll-policy')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class CompanyPayrollPolicyController {
  constructor(private readonly payrollPoliciesService: PayrollPoliciesService) {}

  private assertOwnCompany(user: AuthenticatedUser, routeCompanyId: string) {
    if (user.companyId !== routeCompanyId) {
      throw new NotFoundException();
    }
  }

  @Get()
  @Roles('OWNER')
  async getCompanyPolicy(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PayrollPolicyResponseDto> {
    this.assertOwnCompany(user, id);
    const policy = await this.payrollPoliciesService.getCompanyPolicy(id);
    return plainToInstance(PayrollPolicyResponseDto, policy, { excludeExtraneousValues: true });
  }

  @Put()
  @Roles('OWNER')
  @Audit({ action: 'payroll_adjustment_policy.updated', entityType: 'PayrollAdjustmentPolicy' })
  async upsertCompanyPolicy(
    @Param('id') id: string,
    @Body() body: UpsertPayrollPolicyRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PayrollPolicyResponseDto> {
    this.assertOwnCompany(user, id);
    const policy = await this.payrollPoliciesService.upsertCompanyPolicy(id, body);
    return plainToInstance(PayrollPolicyResponseDto, policy, { excludeExtraneousValues: true });
  }
}
