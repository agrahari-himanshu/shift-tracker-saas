import { Body, Controller, Get, NotFoundException, Param, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { CreatePayrollPeriodRequestDto, PayrollPeriodResponseDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { AuthorizationService } from '../auth/authorization.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { PayrollPeriodsService } from './payroll-periods.service';

/**
 * RestaurantPayrollPeriodsController — `POST /restaurants/:id/payroll-periods`, `OWNER` only.
 * Nothing else in the codebase creates a `PayrollPeriod`; the TDD leaves the creation mechanism
 * to backend-engineer's judgment (§8.3's 2026-09-24 revision note) — this is that judgment call:
 * an explicit creation endpoint under the restaurant sub-resource, same nested-path convention
 * `RestaurantPayrollPolicyController`/`RestaurantDevicesController` already use, rather than an
 * implicit upsert-on-lock (which would make `lock` do double duty as both "create" and
 * "transition state," and would need its own opinion on `periodStart`/`periodEnd` with no
 * request body to source them from).
 *
 * `RestaurantsService.getById` 404s a cross-tenant/nonexistent restaurant id before any period
 * write, same as every other restaurant-scoped controller in this codebase. `OWNER`-only on
 * `create` (unlike the payroll-policy controllers, which also allow `MANAGER` for their own
 * restaurant) — TDD §5's API surface table scopes payroll-period lock/reopen to `OWNER` only, and
 * this create endpoint follows the same role, since it's part of the same lifecycle.
 *
 * `GET` (list) is a read endpoint, not a lifecycle transition, so it follows the read-access
 * pattern `RestaurantPayrollPolicyController`/`TimeLogsController#listForRestaurant` already use
 * instead: `OWNER, MANAGER` (own restaurant only, via `assertManagerAccessToRestaurant` +
 * `AuthorizationService.canAccessRestaurant`) — a manager reading their own restaurant's period
 * list to render a lock-state indicator isn't the same trust boundary as creating/locking/
 * reopening one. `AuditLogInterceptor` stays wired at the class level (structural, TDD §13.3) but
 * carries no `@Audit(...)` metadata on `list` — it's a no-op without that metadata, and audit
 * logging is for writes, not reads.
 */
@ApiTags('payroll-periods')
@ApiBearerAuth('access-token')
@Controller('restaurants/:id/payroll-periods')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class RestaurantPayrollPeriodsController {
  constructor(
    private readonly payrollPeriodsService: PayrollPeriodsService,
    private readonly restaurantsService: RestaurantsService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private async assertManagerAccessToRestaurant(user: AuthenticatedUser, restaurantId: string) {
    if (user.role === 'MANAGER') {
      const hasAccess = await this.authorizationService.canAccessRestaurant(user, restaurantId);
      if (!hasAccess) {
        throw new NotFoundException();
      }
    }
  }

  @Post()
  @Roles('OWNER')
  @Audit({ action: 'payroll_period.created', entityType: 'PayrollPeriod' })
  async create(
    @Param('id') restaurantId: string,
    @Body() body: CreatePayrollPeriodRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PayrollPeriodResponseDto> {
    const restaurant = await this.restaurantsService.getById(restaurantId);
    const period = await this.payrollPeriodsService.createForRestaurant(restaurantId, restaurant.companyId, body);
    return plainToInstance(PayrollPeriodResponseDto, period, { excludeExtraneousValues: true });
  }

  /**
   * `GET /restaurants/:id/payroll-periods` — optional `?coveringDate=<ISO date>` narrows to the
   * single period covering that date (`periodStart <= coveringDate < periodEnd`), for the
   * frontend's "what period covers this TimeLog's date" lock-state lookup; omitted, returns the
   * full list ordered `periodStart desc`.
   */
  @Get()
  @Roles('OWNER', 'MANAGER')
  async list(
    @Param('id') restaurantId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('coveringDate') coveringDate?: string,
  ): Promise<PayrollPeriodResponseDto[]> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const periods = await this.payrollPeriodsService.listByRestaurant(restaurantId, coveringDate ? new Date(coveringDate) : undefined);
    return periods.map((period) => plainToInstance(PayrollPeriodResponseDto, period, { excludeExtraneousValues: true }));
  }
}
