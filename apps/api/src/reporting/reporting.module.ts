import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { AuthModule } from '../auth/auth.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { ReportingController } from './reporting.controller';
import { ReportingService } from './reporting.service';

/**
 * ReportingModule — TDD §18.1. `AuthModule` provides `JwtAuthGuard`/`TenantGuard`/`RolesGuard`/
 * `AuthorizationService`; `RestaurantsModule` provides `RestaurantsService` so the
 * restaurant-scoped routes 404 a cross-tenant/nonexistent restaurant id the same way
 * `TimeLogsController`'s equivalent list route does. `PrismaService` is deliberately not
 * re-declared here — `PrismaModule` is `@Global()` (see `RestaurantsModule`'s own comment on
 * this exact point). `CacheModule`/`ConfigModule`: `RateLimiterService`'s Redis-backed
 * `throttle:report-export:<restaurantId>` counter (TDD §12), same wiring as
 * `SchedulesAiModule`'s `throttle:ai-generate:<companyId>`.
 */
@Module({
  imports: [AuthModule, RestaurantsModule, CacheModule, ConfigModule],
  controllers: [ReportingController],
  providers: [ReportingService, RateLimiterService],
  exports: [ReportingService],
})
export class ReportingModule {}
