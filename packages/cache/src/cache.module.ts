import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { RedisService, REDIS_CLIENT } from './redis/redis.service';
import { FeatureFlagCacheService } from './feature-flag-cache/feature-flag-cache.service';
import { RateLimitCacheService } from './rate-limit-cache/rate-limit-cache.service';

@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('REDIS_URL', 'redis://localhost:6379');
        return new Redis(url, { maxRetriesPerRequest: 3 });
      },
    },
    RedisService,
    FeatureFlagCacheService,
    RateLimitCacheService,
  ],
  // REDIS_CLIENT itself is exported (in addition to the wrapper services above) so a consumer
  // that needs the raw ioredis connection for something the RedisService wrapper doesn't cover
  // (e.g. the realtime module's @socket.io/redis-adapter, which needs its own pub/sub
  // `duplicate()`d connections) can reuse this app's single Redis connection/config instead of
  // opening a second one (TDD §10/§12 — "this project already uses Redis... wire the existing
  // Redis connection/config, don't invent a new one").
  exports: [REDIS_CLIENT, RedisService, FeatureFlagCacheService, RateLimitCacheService],
})
export class CacheModule {}
