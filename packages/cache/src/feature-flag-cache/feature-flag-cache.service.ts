import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

const CACHE_TTL_SECONDS = 300;

@Injectable()
export class FeatureFlagCacheService {
  constructor(private readonly redis: RedisService) {}

  private cacheKey(companyId: string, featureKey: string): string {
    return `flags:${companyId}:${featureKey}`;
  }

  async getFeatureFlagCache(companyId: string, featureKey: string): Promise<boolean | null> {
    const cached = await this.redis.get(this.cacheKey(companyId, featureKey));
    if (cached === null) return null;
    return cached === '1';
  }

  async setFeatureFlagCache(companyId: string, featureKey: string, enabled: boolean): Promise<void> {
    const cacheKey = this.cacheKey(companyId, featureKey);
    await this.redis.set(cacheKey, enabled ? '1' : '0', CACHE_TTL_SECONDS);
  }

  async deleteFeatureFlagCache(companyId: string, featureKey: string): Promise<void> {
    await this.redis.del(this.cacheKey(companyId, featureKey));
  }
}
