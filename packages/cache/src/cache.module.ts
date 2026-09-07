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
  exports: [RedisService, FeatureFlagCacheService, RateLimitCacheService],
})
export class CacheModule {}
