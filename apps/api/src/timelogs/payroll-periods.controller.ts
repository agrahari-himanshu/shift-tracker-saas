import { Controller, Param, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { PayrollPeriodResponseDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { PayrollPeriodsService } from './payroll-periods.service';

/**
 * PayrollPeriodsController — TDD §5's API surface table: `POST /payroll-periods/:id/lock`,
 * `POST /payroll-periods/:id/reopen`, both `OWNER` only. `reopen` IS the unlock action (FDD
 * §7.4 access-symmetry, applied to period state) — there is no separate unlock endpoint.
 *
 * `AuditLogInterceptor` is wired structurally at the class level (TDD §13.3) — `PayrollPeriod`
 * is one of the models §13.3 lists as audited.
 */
@ApiTags('payroll-periods')
@ApiBearerAuth('access-token')
@Controller('payroll-periods')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class PayrollPeriodsController {
  constructor(private readonly payrollPeriodsService: PayrollPeriodsService) {}

  @Post(':id/lock')
  @Roles('OWNER')
  @Audit({ action: 'payroll_period.locked', entityType: 'PayrollPeriod' })
  async lock(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<PayrollPeriodResponseDto> {
    const period = await this.payrollPeriodsService.lock(id, user.userId);
    return plainToInstance(PayrollPeriodResponseDto, period, { excludeExtraneousValues: true });
  }

  @Post(':id/reopen')
  @Roles('OWNER')
  @Audit({ action: 'payroll_period.reopened', entityType: 'PayrollPeriod' })
  async reopen(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<PayrollPeriodResponseDto> {
    const period = await this.payrollPeriodsService.reopen(id, user.userId);
    return plainToInstance(PayrollPeriodResponseDto, period, { excludeExtraneousValues: true });
  }
}
