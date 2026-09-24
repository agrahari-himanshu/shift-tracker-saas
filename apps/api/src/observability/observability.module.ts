import { Module } from '@nestjs/common';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { ObservabilityController } from './observability.controller';
import { ObservabilityService } from './observability.service';

/**
 * ObservabilityModule — TDD §14, houses `POST /client-errors` (the frontend logging-proxy).
 * `CacheModule` provides `RateLimitCacheService`, which `RateLimiterService` (declared as a
 * local provider, same pattern as `devices.module.ts`) wraps for this endpoint's `throttle:
 * client-errors:<scope>` bucket. No `AuthModule`/`TenantGuard` import — this route is
 * deliberately unauthenticated (see `observability.controller.ts`).
 */
@Module({
  imports: [CacheModule],
  controllers: [ObservabilityController],
  providers: [ObservabilityService, RateLimiterService],
})
export class ObservabilityModule {}
