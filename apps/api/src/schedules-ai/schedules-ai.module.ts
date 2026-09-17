import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { SchedulesAiController } from './schedules-ai.controller';
import { SchedulesAiService } from './schedules-ai.service';
import { AI_SCHEDULE_HANDLERS, AiScheduleProcessor } from '@shift-tracker/queue';
import { AiScheduleHandler } from './ai-schedule.handler';
import { GEMINI_SCHEDULE_CLIENT } from './gemini-schedule-client';
import { GeminiHttpScheduleClient } from './gemini-http-schedule.client';

/**
 * SchedulesAiModule — TDD §11/§5.
 * AuthModule: JwtAuthGuard/TenantGuard/RolesGuard/AuthorizationService.
 * FeatureFlagsModule: FeatureFlagService/FeatureFlagGuard for `@RequiresFeature('AI_SCHEDULING')`
 * — never an inline entitlement check.
 * RestaurantsModule: RestaurantsService, so the controller 404s a cross-tenant restaurant id
 * the same way `RestaurantDevicesController`/`RestaurantPayrollPolicyController` do.
 * CacheModule: `RateLimiterService`'s Redis-backed `throttle:ai-generate:<companyId>` counter.
 */
@Module({
  imports: [AuthModule, FeatureFlagsModule, RestaurantsModule, CacheModule, ConfigModule],
  controllers: [SchedulesAiController],
  providers: [
    SchedulesAiService,
    AiScheduleHandler,
    { provide: AI_SCHEDULE_HANDLERS, useExisting: AiScheduleHandler },
    AiScheduleProcessor,
    RateLimiterService,
    { provide: GEMINI_SCHEDULE_CLIENT, useClass: GeminiHttpScheduleClient },
  ],
  exports: [SchedulesAiService, AiScheduleProcessor],
})
export class SchedulesAiModule {}
