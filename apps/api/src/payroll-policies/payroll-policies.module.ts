import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { CompanyPayrollPolicyController } from './company-payroll-policy.controller';
import { RestaurantPayrollPolicyController } from './restaurant-payroll-policy.controller';
import { PayrollPoliciesService } from './payroll-policies.service';

/**
 * PayrollPoliciesModule — TDD §8.2/§5. AuthModule: JwtAuthGuard/TenantGuard/RolesGuard/
 * AuthorizationService. RestaurantsModule: RestaurantsService, so
 * `RestaurantPayrollPolicyController` can 404 a cross-tenant restaurant id the same way
 * `StaffController`/`RestaurantDevicesController` do.
 */
@Module({
  imports: [AuthModule, RestaurantsModule],
  controllers: [CompanyPayrollPolicyController, RestaurantPayrollPolicyController],
  providers: [PayrollPoliciesService],
  exports: [PayrollPoliciesService],
})
export class PayrollPoliciesModule {}
