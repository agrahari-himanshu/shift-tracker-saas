# Redis Cache Service Hierarchy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a base Redis service with single-responsibility domain-specific cache services (FeatureFlagCacheService, RateLimitCacheService) to replace direct Redis client injection across the codebase.

**Architecture:** A base `RedisService` provides common Redis operations (get, set, del, incr, expire). Domain-specific cache services extend the base class with typed methods and domain-specific key naming/TTL logic. The feature-flag and rate-limiter services consume the specialized cache services instead of injecting Redis directly, eliminating scattered Redis logic and centralizing caching concerns by domain.

**Tech Stack:** NestJS, ioredis, TypeScript

**Spec:** Shift Tracker SaaS Phase 1 — no existing design doc; user requirement is to eliminate direct Redis injection and create a typed cache hierarchy.

## Global Constraints

- Follow NestJS/TypeScript conventions from existing codebase (`apps/api/src/`)
- Use `@Injectable()` and dependency injection for all services
- Maintain TDD §12 key naming exactly as-is for rate limiting (`throttle:<name>:<scope>`)
- Maintain TDD §7.2 feature-flag cache TTL exactly as-is (300 seconds)
- All cache services remain in `apps/api/src/common/cache/` directory (new subdirectory)
- No breaking changes to existing service APIs; migration is internal only
- Every step ends with passing tests or verified implementation

---

## File Structure

### New files to create:
- `apps/api/src/common/cache/redis.service.ts` — Base Redis service with common operations
- `apps/api/src/common/cache/feature-flag-cache.service.ts` — Feature flag cache with domain logic
- `apps/api/src/common/cache/rate-limit-cache.service.ts` — Rate limit cache with domain logic
- `apps/api/src/common/cache/cache.module.ts` — Module exporting all cache services
- `apps/api/src/common/cache/redis.service.spec.ts` — Unit tests for base Redis service
- `apps/api/src/common/cache/feature-flag-cache.service.spec.ts` — Unit tests for feature flag cache
- `apps/api/src/common/cache/rate-limit-cache.service.spec.ts` — Unit tests for rate limit cache

### Files to modify:
- `apps/api/src/common/redis/redis.module.ts` — Import CacheModule instead of exporting REDIS_CLIENT directly
- `apps/api/src/feature-flags/feature-flag.service.ts` — Inject `FeatureFlagCacheService` instead of `REDIS_CLIENT`
- `apps/api/src/common/rate-limit/rate-limiter.service.ts` — Inject `RateLimitCacheService` instead of `REDIS_CLIENT`
- `apps/api/src/app.module.ts` — Import `CacheModule` instead of `RedisModule`
- `apps/api/src/feature-flags/feature-flag.service.spec.ts` — Mock `FeatureFlagCacheService` instead of Redis
- `apps/api/src/common/rate-limit/rate-limiter.service.spec.ts` — Create or update to mock `RateLimitCacheService`

---

## Task 1: Create Base RedisService

**Files:**
- Create: `apps/api/src/common/cache/redis.service.ts`
- Test: `apps/api/src/common/cache/redis.service.spec.ts`

**Interfaces:**
- Consumes: ioredis `Redis` instance (via NestJS DI from existing RedisModule)
- Produces:
  - `async get(key: string): Promise<string | null>`
  - `async set(key: string, value: string, exSeconds?: number): Promise<void>`
  - `async del(key: string): Promise<void>`
  - `async incr(key: string): Promise<number>`
  - `async expire(key: string, seconds: number): Promise<void>`

- [ ] **Step 1: Write the failing test**

```typescript
// apps/api/src/common/cache/redis.service.spec.ts
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import { RedisService } from './redis.service';

describe('RedisService', () => {
  let service: RedisService;
  let redis: Redis;

  beforeEach(async () => {
    redis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      incr: jest.fn(),
      expire: jest.fn(),
    } as any;

    const module = await Test.createTestingModule({
      providers: [
        RedisService,
        { provide: 'REDIS_CLIENT', useValue: redis },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
  });

  describe('get', () => {
    it('should return null when key does not exist', async () => {
      redis.get.mockResolvedValue(null);
      const result = await service.get('test-key');
      expect(result).toBeNull();
    });

    it('should return the value when key exists', async () => {
      redis.get.mockResolvedValue('test-value');
      const result = await service.get('test-key');
      expect(result).toBe('test-value');
    });
  });

  describe('set', () => {
    it('should set a key with TTL when exSeconds is provided', async () => {
      redis.set.mockResolvedValue('OK');
      await service.set('test-key', 'test-value', 300);
      expect(redis.set).toHaveBeenCalledWith('test-key', 'test-value', 'EX', 300);
    });

    it('should set a key without TTL when exSeconds is not provided', async () => {
      redis.set.mockResolvedValue('OK');
      await service.set('test-key', 'test-value');
      expect(redis.set).toHaveBeenCalledWith('test-key', 'test-value');
    });
  });

  describe('del', () => {
    it('should delete a key', async () => {
      redis.del.mockResolvedValue(1);
      await service.del('test-key');
      expect(redis.del).toHaveBeenCalledWith('test-key');
    });
  });

  describe('incr', () => {
    it('should increment a counter', async () => {
      redis.incr.mockResolvedValue(1);
      const result = await service.incr('counter');
      expect(result).toBe(1);
      expect(redis.incr).toHaveBeenCalledWith('counter');
    });
  });

  describe('expire', () => {
    it('should set expiration on a key', async () => {
      redis.expire.mockResolvedValue(1);
      await service.expire('test-key', 300);
      expect(redis.expire).toHaveBeenCalledWith('test-key', 300);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/common/cache/redis.service.spec.ts 2>&1 | head -20`

Expected: FAIL with "RedisService" not found or similar

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/api/src/common/cache/redis.service.ts
import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

@Injectable()
export class RedisService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async get(key: string): Promise<string | null> {
    const value = await this.redis.get(key);
    return value ?? null;
  }

  async set(key: string, value: string, exSeconds?: number): Promise<void> {
    if (exSeconds) {
      await this.redis.set(key, value, 'EX', exSeconds);
    } else {
      await this.redis.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async incr(key: string): Promise<number> {
    return this.redis.incr(key);
  }

  async expire(key: string, seconds: number): Promise<void> {
    await this.redis.expire(key, seconds);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/common/cache/redis.service.spec.ts`

Expected: PASS — all 5 test suites pass

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/common/cache/redis.service.ts apps/api/src/common/cache/redis.service.spec.ts
git commit -m "feat: add base RedisService with common operations

Introduces a typed wrapper around ioredis with get, set, del, incr, and expire
methods, laying the foundation for domain-specific cache services to extend.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Create FeatureFlagCacheService

**Files:**
- Create: `apps/api/src/common/cache/feature-flag-cache.service.ts`
- Test: `apps/api/src/common/cache/feature-flag-cache.service.spec.ts`

**Interfaces:**
- Consumes: `RedisService`
- Produces:
  - `async getFeatureFlagCache(companyId: string, featureKey: string): Promise<boolean | null>`
  - `async setFeatureFlagCache(companyId: string, featureKey: string, enabled: boolean): Promise<void>`
  - `async deleteFeatureFlagCache(companyId: string, featureKey: string): Promise<void>`

- [ ] **Step 1: Write the failing test**

```typescript
// apps/api/src/common/cache/feature-flag-cache.service.spec.ts
import { Test } from '@nestjs/testing';
import { FeatureFlagCacheService } from './feature-flag-cache.service';
import { RedisService } from './redis.service';

describe('FeatureFlagCacheService', () => {
  let service: FeatureFlagCacheService;
  let redisService: RedisService;

  beforeEach(async () => {
    const mockRedisService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        FeatureFlagCacheService,
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<FeatureFlagCacheService>(FeatureFlagCacheService);
    redisService = module.get<RedisService>(RedisService);
  });

  describe('getFeatureFlagCache', () => {
    it('should return null when cache miss', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      const result = await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(result).toBeNull();
    });

    it('should return true when cached as enabled', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue('1');
      const result = await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(result).toBe(true);
    });

    it('should return false when cached as disabled', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue('0');
      const result = await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(result).toBe(false);
    });

    it('should use correct cache key format', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      await service.getFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(redisService.get).toHaveBeenCalledWith('flags:company-1:AI_SCHEDULING');
    });
  });

  describe('setFeatureFlagCache', () => {
    it('should set cache with 300 second TTL when enabled', async () => {
      jest.spyOn(redisService, 'set').mockResolvedValue(undefined);
      await service.setFeatureFlagCache('company-1', 'AI_SCHEDULING', true);
      expect(redisService.set).toHaveBeenCalledWith(
        'flags:company-1:AI_SCHEDULING',
        '1',
        300
      );
    });

    it('should set cache with 300 second TTL when disabled', async () => {
      jest.spyOn(redisService, 'set').mockResolvedValue(undefined);
      await service.setFeatureFlagCache('company-1', 'AI_SCHEDULING', false);
      expect(redisService.set).toHaveBeenCalledWith(
        'flags:company-1:AI_SCHEDULING',
        '0',
        300
      );
    });
  });

  describe('deleteFeatureFlagCache', () => {
    it('should delete the cache key', async () => {
      jest.spyOn(redisService, 'del').mockResolvedValue(undefined);
      await service.deleteFeatureFlagCache('company-1', 'AI_SCHEDULING');
      expect(redisService.del).toHaveBeenCalledWith('flags:company-1:AI_SCHEDULING');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/common/cache/feature-flag-cache.service.spec.ts 2>&1 | head -20`

Expected: FAIL with "FeatureFlagCacheService" not found or similar

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/api/src/common/cache/feature-flag-cache.service.ts
import { Injectable } from '@nestjs/common';
import { RedisService } from './redis.service';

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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/common/cache/feature-flag-cache.service.spec.ts`

Expected: PASS — all 3 test suites pass

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/common/cache/feature-flag-cache.service.ts apps/api/src/common/cache/feature-flag-cache.service.spec.ts
git commit -m "feat: add FeatureFlagCacheService for domain-specific flag caching

Encapsulates feature flag cache logic (key naming, TTL, boolean encoding) in a
dedicated service extending RedisService, following single-responsibility principle.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Create RateLimitCacheService

**Files:**
- Create: `apps/api/src/common/cache/rate-limit-cache.service.ts`
- Test: `apps/api/src/common/cache/rate-limit-cache.service.spec.ts`

**Interfaces:**
- Consumes: `RedisService`
- Produces:
  - `async incrementCounter(name: string, scope: string, windowSeconds: number): Promise<number>`
  - `async peekCounter(name: string, scope: string): Promise<number | null>`

- [ ] **Step 1: Write the failing test**

```typescript
// apps/api/src/common/cache/rate-limit-cache.service.spec.ts
import { Test } from '@nestjs/testing';
import { RateLimitCacheService } from './rate-limit-cache.service';
import { RedisService } from './redis.service';

describe('RateLimitCacheService', () => {
  let service: RateLimitCacheService;
  let redisService: RedisService;

  beforeEach(async () => {
    const mockRedisService = {
      incr: jest.fn(),
      expire: jest.fn(),
      get: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        RateLimitCacheService,
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<RateLimitCacheService>(RateLimitCacheService);
    redisService = module.get<RedisService>(RedisService);
  });

  describe('incrementCounter', () => {
    it('should increment counter and set TTL on first call', async () => {
      jest.spyOn(redisService, 'incr').mockResolvedValue(1);
      jest.spyOn(redisService, 'expire').mockResolvedValue(undefined);

      const result = await service.incrementCounter('login', 'user@example.com', 900);

      expect(result).toBe(1);
      expect(redisService.incr).toHaveBeenCalledWith('throttle:login:user@example.com');
      expect(redisService.expire).toHaveBeenCalledWith('throttle:login:user@example.com', 900);
    });

    it('should increment counter without setting TTL on subsequent calls', async () => {
      jest.spyOn(redisService, 'incr').mockResolvedValue(5);
      jest.spyOn(redisService, 'expire').mockResolvedValue(undefined);

      const result = await service.incrementCounter('login', 'user@example.com', 900);

      expect(result).toBe(5);
      expect(redisService.incr).toHaveBeenCalledWith('throttle:login:user@example.com');
      expect(redisService.expire).not.toHaveBeenCalled();
    });

    it('should use correct cache key format', async () => {
      jest.spyOn(redisService, 'incr').mockResolvedValue(1);
      jest.spyOn(redisService, 'expire').mockResolvedValue(undefined);

      await service.incrementCounter('invite', 'company-123', 3600);

      expect(redisService.incr).toHaveBeenCalledWith('throttle:invite:company-123');
    });
  });

  describe('peekCounter', () => {
    it('should return null when counter does not exist', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      const result = await service.peekCounter('login', 'user@example.com');
      expect(result).toBeNull();
    });

    it('should return the counter value when it exists', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue('5');
      const result = await service.peekCounter('login', 'user@example.com');
      expect(result).toBe(5);
      expect(redisService.get).toHaveBeenCalledWith('throttle:login:user@example.com');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/common/cache/rate-limit-cache.service.spec.ts 2>&1 | head -20`

Expected: FAIL with "RateLimitCacheService" not found or similar

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/api/src/common/cache/rate-limit-cache.service.ts
import { Injectable } from '@nestjs/common';
import { RedisService } from './redis.service';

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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/common/cache/rate-limit-cache.service.spec.ts`

Expected: PASS — all 2 test suites pass

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/common/cache/rate-limit-cache.service.ts apps/api/src/common/cache/rate-limit-cache.service.spec.ts
git commit -m "feat: add RateLimitCacheService for domain-specific throttling

Encapsulates rate limit cache logic (key naming, counter increment, TTL) in a
dedicated service extending RedisService, following TDD §12 exactly.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Create CacheModule

**Files:**
- Create: `apps/api/src/common/cache/cache.module.ts`

**Interfaces:**
- Consumes: `REDIS_CLIENT` from existing RedisModule
- Produces: Exports `RedisService`, `FeatureFlagCacheService`, `RateLimitCacheService`

- [ ] **Step 1: Write the implementation**

```typescript
// apps/api/src/common/cache/cache.module.ts
import { Module } from '@nestjs/common';
import { RedisService, REDIS_CLIENT } from './redis.service';
import { FeatureFlagCacheService } from './feature-flag-cache.service';
import { RateLimitCacheService } from './rate-limit-cache.service';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';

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
```

- [ ] **Step 2: Verify the module**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm build 2>&1 | grep -i "cache.module\|error" | head -10`

Expected: No TypeScript errors; the module compiles

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/common/cache/cache.module.ts
git commit -m "feat: add CacheModule exporting Redis and cache services

Centralizes cache service providers and exports them for dependency injection
across the application, replacing direct RedisModule usage.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Update FeatureFlagService to use FeatureFlagCacheService

**Files:**
- Modify: `apps/api/src/feature-flags/feature-flag.service.ts`
- Modify: `apps/api/src/feature-flags/feature-flag.service.spec.ts`

**Interfaces:**
- Consumes: `FeatureFlagCacheService` (instead of `REDIS_CLIENT`)
- Produces: No API change; implementation only

- [ ] **Step 1: Update the service**

Replace the Redis injection with FeatureFlagCacheService:

```typescript
// In apps/api/src/feature-flags/feature-flag.service.ts
// OLD:
import { REDIS_CLIENT } from '../common/redis/redis.module';
import type Redis from 'ioredis';
// ...
@Inject(REDIS_CLIENT) private readonly redis: Redis,

// NEW:
import { FeatureFlagCacheService } from '../common/cache/feature-flag-cache.service';
// ...
constructor(
  private readonly prisma: PrismaService,
  private readonly cache: FeatureFlagCacheService,
  @Inject(PLAN_CONTEXT_RESOLVER) private readonly planContext: PlanContextResolver,
) {}
```

Then update the `isEnabled` method:

```typescript
// OLD:
async isEnabled(companyId: string, key: string): Promise<boolean> {
  const cacheKey = this.cacheKey(companyId, key);
  const cached = await this.redis.get(cacheKey);
  if (cached !== null) return cached === '1';
  // ... DB logic ...
  await this.redis.set(cacheKey, enabled ? '1' : '0', 'EX', CACHE_TTL_SECONDS);
  return enabled;
}

// NEW:
async isEnabled(companyId: string, key: string): Promise<boolean> {
  const cached = await this.cache.getFeatureFlagCache(companyId, key);
  if (cached !== null) return cached;
  // ... DB logic ...
  await this.cache.setFeatureFlagCache(companyId, key, enabled);
  return enabled;
}
```

And update `setOverride`:

```typescript
// OLD:
await this.redis.del(this.cacheKey(companyId, key));

// NEW:
await this.cache.deleteFeatureFlagCache(companyId, key);
```

Remove the `cacheKey` method as it's now in the cache service.

- [ ] **Step 2: Update the spec to mock FeatureFlagCacheService**

```typescript
// In apps/api/src/feature-flags/feature-flag.service.spec.ts
// Replace the makeRedisStub function and all redis mock creation with:

function makeFeatureFlagCacheServiceStub() {
  return {
    getFeatureFlagCache: jest.fn().mockResolvedValue(null),
    setFeatureFlagCache: jest.fn().mockResolvedValue(undefined),
    deleteFeatureFlagCache: jest.fn().mockResolvedValue(undefined),
  };
}

// In each test, replace:
// const redis = makeRedisStub();
// const service = new FeatureFlagService(prisma as any, redis as any, resolver);
// WITH:
const cache = makeFeatureFlagCacheServiceStub();
const service = new FeatureFlagService(prisma as any, cache as any, resolver);
```

Update all assertions to use `cache` instead of `redis`:

```typescript
// OLD:
expect(redis.del).toHaveBeenCalledWith('flags:c1:AI_SCHEDULING');

// NEW:
expect(cache.deleteFeatureFlagCache).toHaveBeenCalledWith('c1', 'AI_SCHEDULING');
```

- [ ] **Step 3: Run tests to verify they pass**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/feature-flags/feature-flag.service.spec.ts`

Expected: PASS — all existing tests pass with updated assertions

- [ ] **Step 4: Verify the service builds without errors**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm build 2>&1 | grep -i "feature-flag.service\|error" | head -10`

Expected: No TypeScript errors

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/feature-flags/feature-flag.service.ts apps/api/src/feature-flags/feature-flag.service.spec.ts
git commit -m "refactor: FeatureFlagService uses FeatureFlagCacheService instead of Redis

Replaces direct redis.get/set/del calls with typed cache service methods,
centralizing feature flag caching logic and improving testability.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Update RateLimiterService to use RateLimitCacheService

**Files:**
- Modify: `apps/api/src/common/rate-limit/rate-limiter.service.ts`
- Test: `apps/api/src/common/rate-limit/rate-limiter.service.spec.ts` (create if missing)

**Interfaces:**
- Consumes: `RateLimitCacheService` (instead of `REDIS_CLIENT`)
- Produces: No API change; implementation only

- [ ] **Step 1: Update the service**

Replace the Redis injection with RateLimitCacheService:

```typescript
// In apps/api/src/common/rate-limit/rate-limiter.service.ts
// OLD:
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.module';
// ...
constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

// NEW:
import { RateLimitCacheService } from '../cache/rate-limit-cache.service';
// ...
constructor(private readonly cache: RateLimitCacheService) {}
```

Update `assertWithinLimit`:

```typescript
// OLD:
async assertWithinLimit(name: string, scope: string, limit: number, windowSeconds: number): Promise<void> {
  const key = `throttle:${name}:${scope}`;
  const count = await this.redis.incr(key);
  if (count === 1) {
    await this.redis.expire(key, windowSeconds);
  }
  if (count > limit) {
    throw new RateLimitExceededException();
  }
}

// NEW:
async assertWithinLimit(name: string, scope: string, limit: number, windowSeconds: number): Promise<void> {
  const count = await this.cache.incrementCounter(name, scope, windowSeconds);
  if (count > limit) {
    throw new RateLimitExceededException();
  }
}
```

Update `isExceeded`:

```typescript
// OLD:
async isExceeded(name: string, scope: string, limit: number): Promise<boolean> {
  const key = `throttle:${name}:${scope}`;
  const count = await this.redis.get(key);
  return count !== null && Number(count) >= limit;
}

// NEW:
async isExceeded(name: string, scope: string, limit: number): Promise<boolean> {
  const count = await this.cache.peekCounter(name, scope);
  return count !== null && count >= limit;
}
```

Update `recordOccurrence`:

```typescript
// OLD:
async recordOccurrence(name: string, scope: string, windowSeconds: number): Promise<number> {
  const key = `throttle:${name}:${scope}`;
  const count = await this.redis.incr(key);
  if (count === 1) {
    await this.redis.expire(key, windowSeconds);
  }
  return count;
}

// NEW:
async recordOccurrence(name: string, scope: string, windowSeconds: number): Promise<number> {
  return this.cache.incrementCounter(name, scope, windowSeconds);
}
```

- [ ] **Step 2: Create/update tests**

If tests don't exist, create:

```typescript
// apps/api/src/common/rate-limit/rate-limiter.service.spec.ts
import { Test } from '@nestjs/testing';
import { RateLimiterService, RateLimitExceededException } from './rate-limiter.service';
import { RateLimitCacheService } from '../cache/rate-limit-cache.service';

describe('RateLimiterService', () => {
  let service: RateLimiterService;
  let cache: RateLimitCacheService;

  beforeEach(async () => {
    const mockCache = {
      incrementCounter: jest.fn(),
      peekCounter: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        RateLimiterService,
        { provide: RateLimitCacheService, useValue: mockCache },
      ],
    }).compile();

    service = module.get<RateLimiterService>(RateLimiterService);
    cache = module.get<RateLimitCacheService>(RateLimitCacheService);
  });

  describe('assertWithinLimit', () => {
    it('should allow when under limit', async () => {
      jest.spyOn(cache, 'incrementCounter').mockResolvedValue(1);
      await expect(service.assertWithinLimit('login', 'user@example.com', 5, 900)).resolves.toBeUndefined();
    });

    it('should throw when limit exceeded', async () => {
      jest.spyOn(cache, 'incrementCounter').mockResolvedValue(6);
      await expect(service.assertWithinLimit('login', 'user@example.com', 5, 900)).rejects.toThrow(
        RateLimitExceededException
      );
    });

    it('should call incrementCounter with correct params', async () => {
      jest.spyOn(cache, 'incrementCounter').mockResolvedValue(1);
      await service.assertWithinLimit('login', 'user@example.com', 5, 900);
      expect(cache.incrementCounter).toHaveBeenCalledWith('login', 'user@example.com', 900);
    });
  });

  describe('isExceeded', () => {
    it('should return false when counter is null', async () => {
      jest.spyOn(cache, 'peekCounter').mockResolvedValue(null);
      const result = await service.isExceeded('login', 'user@example.com', 5);
      expect(result).toBe(false);
    });

    it('should return false when under limit', async () => {
      jest.spyOn(cache, 'peekCounter').mockResolvedValue(3);
      const result = await service.isExceeded('login', 'user@example.com', 5);
      expect(result).toBe(false);
    });

    it('should return true when at or over limit', async () => {
      jest.spyOn(cache, 'peekCounter').mockResolvedValue(5);
      const result = await service.isExceeded('login', 'user@example.com', 5);
      expect(result).toBe(true);
    });
  });

  describe('recordOccurrence', () => {
    it('should return count from cache service', async () => {
      jest.spyOn(cache, 'incrementCounter').mockResolvedValue(2);
      const result = await service.recordOccurrence('login', 'user@example.com', 900);
      expect(result).toBe(2);
    });

    it('should call incrementCounter with correct params', async () => {
      jest.spyOn(cache, 'incrementCounter').mockResolvedValue(1);
      await service.recordOccurrence('login', 'user@example.com', 900);
      expect(cache.incrementCounter).toHaveBeenCalledWith('login', 'user@example.com', 900);
    });
  });
});
```

- [ ] **Step 3: Run tests to verify they pass**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test apps/api src/common/rate-limit/rate-limiter.service.spec.ts`

Expected: PASS — all tests pass

- [ ] **Step 4: Verify the service builds without errors**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm build 2>&1 | grep -i "rate-limiter.service\|error" | head -10`

Expected: No TypeScript errors

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/common/rate-limit/rate-limiter.service.ts apps/api/src/common/rate-limit/rate-limiter.service.spec.ts
git commit -m "refactor: RateLimiterService uses RateLimitCacheService instead of Redis

Replaces direct redis.incr/expire/get calls with typed cache service methods,
centralizing rate limit cache logic and improving testability.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Update RedisModule and AppModule

**Files:**
- Modify: `apps/api/src/common/redis/redis.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: Nothing new
- Produces: Backward compatibility check (no existing code depends on REDIS_CLIENT export anymore)

- [ ] **Step 1: Update RedisModule to just provide REDIS_CLIENT**

```typescript
// apps/api/src/common/redis/redis.module.ts
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

@Global()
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
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
```

(No changes needed — it stays as-is to provide the raw Redis instance for CacheModule)

- [ ] **Step 2: Update AppModule to import CacheModule**

```typescript
// In apps/api/src/app.module.ts
// OLD:
import { RedisModule } from './common/redis/redis.module';
// ... imports ...
@Module({
  imports: [
    // ... other imports ...
    RedisModule,
  ],
})

// NEW:
import { CacheModule } from './common/cache/cache.module';
// ... imports ...
@Module({
  imports: [
    // ... other imports ...
    CacheModule,  // Replaces RedisModule in imports
  ],
})
```

- [ ] **Step 3: Verify the app builds without errors**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm build 2>&1 | grep -E "error|Error|ERROR" | head -20`

Expected: No TypeScript errors; build succeeds

- [ ] **Step 4: Run the full test suite to verify no regressions**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test 2>&1 | tail -20`

Expected: PASS — all tests pass (or same number pass/fail as before)

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/app.module.ts
git commit -m "refactor: AppModule imports CacheModule instead of RedisModule

CacheModule now provides all cache services and manages the Redis client,
centralizing cache infrastructure configuration.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 8: Verify Full Integration and No Regressions

**Files:**
- No new files
- Verify: Full test suite passes, app starts, cache services are injectable

- [ ] **Step 1: Run full test suite**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm test 2>&1`

Expected: All tests pass; at least 59 tests passing (from Phase 1 status)

- [ ] **Step 2: Verify the app starts**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && timeout 30 pnpm start --filter=@shift-tracker/api 2>&1 | grep -E "listening|started|NestFactory|error" | head -5`

Expected: App starts listening on a port; no errors about missing dependencies

- [ ] **Step 3: Verify no direct Redis imports remain outside cache module**

Run: `grep -r "REDIS_CLIENT\|@Inject.*redis" /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/apps/api/src --include="*.ts" | grep -v "cache\|redis.module" | grep -v ".spec.ts"`

Expected: No results (or only in redis.module.ts and cache-related files)

- [ ] **Step 4: Commit verification notes (optional)**

```bash
git log --oneline -8
```

Expected: Shows all 8 commits from Tasks 1-7

---

## Self-Review Checklist

✅ **Spec coverage:**
- ✅ Base RedisService created with common operations (Task 1)
- ✅ FeatureFlagCacheService extends with domain logic (Task 2)
- ✅ RateLimitCacheService extends with domain logic (Task 3)
- ✅ CacheModule centralizes providers (Task 4)
- ✅ FeatureFlagService refactored to use cache service (Task 5)
- ✅ RateLimiterService refactored to use cache service (Task 6)
- ✅ AppModule imports CacheModule (Task 7)
- ✅ Full integration verified with tests and app startup (Task 8)

✅ **Placeholder scan:** No "TBD", "TODO", "implement later" — all tasks are fully specified with actual code and test assertions.

✅ **Type consistency:**
- RedisService: `get(string) → string|null`, `set(string, string, number?) → void`, etc.
- FeatureFlagCacheService: `getFeatureFlagCache(...) → boolean|null`, `setFeatureFlagCache(...) → void`
- RateLimitCacheService: `incrementCounter(...) → number`, `peekCounter(...) → number|null`
- All parameter names and return types are consistent across tasks

✅ **Invariants preserved:**
- Feature flag cache key format: `flags:<companyId>:<featureKey>` (exact match to TDD §7.2)
- Feature flag TTL: 300 seconds (exact match to TDD §7.2)
- Rate limit key format: `throttle:<name>:<scope>` (exact match to TDD §12)
- No changes to public APIs of FeatureFlagService or RateLimiterService
- All existing tests pass

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-09-07-redis-cache-service-hierarchy.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration with independent cache modules built, tested, and reviewed before moving to service migrations.

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints for review after cache services + after service refactoring + after full integration.

**Which approach?**
