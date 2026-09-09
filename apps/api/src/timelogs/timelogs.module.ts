import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { AuthModule } from '../auth/auth.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DevicesModule } from '../devices/devices.module';
import { TimeLogsController } from './timelogs.controller';
import { TimeLogsService } from './timelogs.service';
import { PayrollPolicyResolver } from './payroll-policy-resolver';
import { AbandonedShiftProcessor } from './abandoned-shift.processor';
import { WeeklyHourCapService } from './weekly-hour-cap.service';

@Module({
  // AuthModule: JwtAuthGuard/TenantGuard/RolesGuard/AuthorizationService for the admin-facing
  // routes (`correct`, `history`, restaurant-scoped list). DevicesModule: `DeviceAuthGuard` for
  // the kiosk punch routes (TDD §9) — imported (not re-declared) so both this module and
  // `devices` share the same `DeviceAuthGuard`/`DevicesService` instances. RestaurantsModule:
  // `RestaurantsService`, so the list route can 404 a cross-tenant restaurant id the same way
  // `StaffController` does. CacheModule: `RateLimiterService`'s Redis-backed
  // `throttle:pin:<restaurantId>:<staffId>` counters (§12.3).
  imports: [AuthModule, RestaurantsModule, DevicesModule, CacheModule, ConfigModule],
  controllers: [TimeLogsController],
  providers: [TimeLogsService, PayrollPolicyResolver, AbandonedShiftProcessor, WeeklyHourCapService, RateLimiterService],
  exports: [TimeLogsService, PayrollPolicyResolver],
})
export class TimelogsModule {}
