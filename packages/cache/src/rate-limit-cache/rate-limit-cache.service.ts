import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class RateLimitCacheService {
  constructor(private readonly redis: RedisService) {}

  private cacheKey(name: string, scope: string): string {
    return `throttle:${name}:${scope}`;
  }

  async incrementCounter(name: string, scope: string, windowSeconds: number): Promise<number> {
    const key = this.cacheKey(name, scope);
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, windowSeconds);
    }
    return count;
  }

  async peekCounter(name: string, scope: string): Promise<number | null> {
    const key = this.cacheKey(name, scope);
    const value = await this.redis.get(key);
    if (value === null) return null;
    return Number(value);
  }
}
