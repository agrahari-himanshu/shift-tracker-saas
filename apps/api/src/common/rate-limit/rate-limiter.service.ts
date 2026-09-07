import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { RateLimitCacheService } from '../cache/rate-limit-cache.service';

export class RateLimitExceededException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.TOO_MANY_REQUESTS, errorCode: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests. Try again later.' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/**
 * Redis-backed fixed-window limiter matching TDD §12's `throttle:<name>:<scope>` key naming
 * exactly (e.g. `throttle:login:<email>`, `throttle:invite:<companyId>`). Used directly by
 * services/controllers rather than a generic per-IP guard, since every named limit in §12 is
 * scoped by something other than IP (account email, companyId, restaurantId+staffId).
 */
@Injectable()
export class RateLimiterService {
  constructor(private readonly cache: RateLimitCacheService) {}

  /** Throws RateLimitExceededException if the named/scoped bucket is already at its limit. */
  async assertWithinLimit(name: string, scope: string, limit: number, windowSeconds: number): Promise<void> {
    const count = await this.cache.incrementCounter(name, scope, windowSeconds);
    if (count > limit) {
      throw new RateLimitExceededException();
    }
  }

  /** Peek without incrementing — used to gate an action on an already-exhausted bucket. */
  async isExceeded(name: string, scope: string, limit: number): Promise<boolean> {
    const count = await this.cache.peekCounter(name, scope);
    return count !== null && count >= limit;
  }

  /** Records one occurrence (e.g. a failed login attempt) into the named/scoped bucket. */
  async recordOccurrence(name: string, scope: string, windowSeconds: number): Promise<number> {
    return this.cache.incrementCounter(name, scope, windowSeconds);
  }
}
