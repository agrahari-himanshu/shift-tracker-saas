import { Module } from '@nestjs/common';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { DevicesModule } from '../devices/devices.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { StaffIdentifyController } from './staff-identify.controller';
import { StaffStatusController } from './staff-status.controller';

/**
 * `StaffController` itself is declared as a nested resource controller on `RestaurantsModule`
 * (`restaurants/:restaurantId/staff`), alongside `RestaurantsController` — see that module's
 * doc comment. This module hosts `StaffIdentifyController`'s device-guarded `POST
 * /staff/identify` instead: a top-level (not restaurant-nested) route that needs
 * `DevicesModule`'s `DeviceAuthGuard` rather than the JWT/RBAC trio, so it can't share
 * `RestaurantsController`'s class-level guards.
 *
 * `RestaurantsModule` is imported (not re-declared) to reuse its exported `StaffService`
 * instance rather than stand up a second, redundant DI registration of the same class.
 * `CacheModule`: `RateLimiterService`'s Redis-backed `throttle:pin-identify:<restaurantId>`
 * counter (TDD §12.3's pattern, adapted — see `StaffIdentifyController`'s doc comment).
 *
 * `StaffStatusController` (`GET /staff/:id/current-status`, TDD §5/§9's revision note) is
 * declared here for the same reason — another top-level, device-guarded route that reuses the
 * same `StaffService` instance rather than a second DI registration.
 */
@Module({
  imports: [DevicesModule, RestaurantsModule, CacheModule],
  controllers: [StaffIdentifyController, StaffStatusController],
  providers: [RateLimiterService],
})
export class StaffModule {}
