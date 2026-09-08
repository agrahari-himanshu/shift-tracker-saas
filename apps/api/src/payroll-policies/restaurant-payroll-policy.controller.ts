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
import { AuthorizationService } from '../auth/authorization.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { PayrollPoliciesService } from './payroll-policies.service';

/**
 * RestaurantPayrollPolicyController — TDD §5: `GET/PUT /restaurants/:id/payroll-policy`,
 * `OWNER, MANAGER` (own restaurant only). A separate controller from `CompanyPayrollPolicy
 * Controller` — same convention `RestaurantDevicesController` documents (a restaurant
 * sub-resource under its own nested path, not a second unrelated prefix on one controller).
 *
 * `RestaurantsService.getById` 404s a cross-tenant/nonexistent restaurant id before any policy
 * lookup; `assertManagerAccessToRestaurant` additionally 404s a same-company `MANAGER` who isn't
 * assigned to this specific restaurant (§4.3's disclosure rule applies to both cases).
 */
@ApiTags('payroll-policies')
@ApiBearerAuth('access-token')
@Controller('restaurants/:id/payroll-policy')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class RestaurantPayrollPolicyController {
  constructor(
    private readonly payrollPoliciesService: PayrollPoliciesService,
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

  @Get()
  @Roles('OWNER', 'MANAGER')
  async getRestaurantPolicy(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PayrollPolicyResponseDto> {
    const restaurant = await this.restaurantsService.getById(id);
    await this.assertManagerAccessToRestaurant(user, id);
    const policy = await this.payrollPoliciesService.getRestaurantPolicy(restaurant.companyId, id);
    return plainToInstance(PayrollPolicyResponseDto, policy, { excludeExtraneousValues: true });
  }

  @Put()
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'payroll_adjustment_policy.updated', entityType: 'PayrollAdjustmentPolicy' })
  async upsertRestaurantPolicy(
    @Param('id') id: string,
    @Body() body: UpsertPayrollPolicyRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PayrollPolicyResponseDto> {
    const restaurant = await this.restaurantsService.getById(id);
    await this.assertManagerAccessToRestaurant(user, id);
    const policy = await this.payrollPoliciesService.upsertRestaurantPolicy(restaurant.companyId, id, body);
    return plainToInstance(PayrollPolicyResponseDto, policy, { excludeExtraneousValues: true });
  }
}
