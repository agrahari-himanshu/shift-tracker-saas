# Reorganize Services to Packages (Proper Nested Structure) Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Move cache and rate-limiter services from `apps/api/src/common/` to reusable packages with proper nested folder structure: each service in its own folder (no "service" suffix), service file matches folder name, tests in dedicated `test/` subfolder.

**Architecture:** 
- `packages/cache/src/{redis,feature-flag-cache,rate-limit-cache}/` with `.ts` files
- `packages/cache/test/{redis,feature-flag-cache,rate-limit-cache}/` with `.spec.ts` files
- `packages/rate-limiter/src/{rate-limiter}/` and `packages/rate-limiter/test/{rate-limiter}/`

**Tech Stack:** NestJS, TypeScript, pnpm workspaces

---

## File Structure

**packages/cache/src/**
```
redis/
  redis.ts
feature-flag-cache/
  feature-flag-cache.ts
rate-limit-cache/
  rate-limit-cache.ts
cache.module.ts
index.ts
```

**packages/cache/test/**
```
redis/
  redis.spec.ts
feature-flag-cache/
  feature-flag-cache.spec.ts
rate-limit-cache/
  rate-limit-cache.spec.ts
```

**packages/rate-limiter/src/**
```
rate-limiter/
  rate-limiter.ts
index.ts
```

**packages/rate-limiter/test/**
```
rate-limiter/
  rate-limiter.spec.ts
```

---

## Task 1: Scaffold packages/cache with nested structure

- [ ] Create `packages/cache/package.json`
- [ ] Create `packages/cache/tsconfig.json`  
- [ ] Create `packages/cache/jest.config.js`
- [ ] Create nested directories: `src/{redis,feature-flag-cache,rate-limit-cache}` and `test/{redis,feature-flag-cache,rate-limit-cache}`
- [ ] Commit scaffolding

## Task 2: Move Redis service to packages/cache/src/redis/

- [ ] Copy `apps/api/src/common/cache/redis.service.ts` → `packages/cache/src/redis/redis.ts`
- [ ] Create `packages/cache/src/index.ts` with exports
- [ ] Commit

## Task 3: Move FeatureFlagCacheService to packages/cache/src/feature-flag-cache/

- [ ] Copy `apps/api/src/common/cache/feature-flag-cache.service.ts` → `packages/cache/src/feature-flag-cache/feature-flag-cache.ts`
- [ ] Update imports if needed
- [ ] Commit

## Task 4: Move RateLimitCacheService to packages/cache/src/rate-limit-cache/

- [ ] Copy `apps/api/src/common/cache/rate-limit-cache.service.ts` → `packages/cache/src/rate-limit-cache/rate-limit-cache.ts`
- [ ] Update imports if needed
- [ ] Commit

## Task 5: Move CacheModule to packages/cache/src/

- [ ] Copy `apps/api/src/common/cache/cache.module.ts` → `packages/cache/src/cache.module.ts`
- [ ] Update all internal imports to new paths
- [ ] Update index.ts exports
- [ ] Commit

## Task 6: Move cache tests to packages/cache/test/ with nested structure

- [ ] Copy `apps/api/src/common/cache/redis.service.spec.ts` → `packages/cache/test/redis/redis.spec.ts`
- [ ] Copy feature-flag-cache.service.spec.ts → `packages/cache/test/feature-flag-cache/feature-flag-cache.spec.ts`
- [ ] Copy rate-limit-cache.service.spec.ts → `packages/cache/test/rate-limit-cache/rate-limit-cache.spec.ts`
- [ ] Update all test imports to use new paths (`../src/redis/redis` etc)
- [ ] Verify tests pass
- [ ] Commit

## Task 7: Scaffold packages/rate-limiter with nested structure

- [ ] Create `packages/rate-limiter/package.json` (depends on @shift-tracker/cache)
- [ ] Create `packages/rate-limiter/tsconfig.json`
- [ ] Create `packages/rate-limiter/jest.config.js`
- [ ] Create nested directories: `src/rate-limiter` and `test/rate-limiter`
- [ ] Commit

## Task 8: Move RateLimiterService to packages/rate-limiter/src/rate-limiter/

- [ ] Copy `apps/api/src/common/rate-limit/rate-limiter.service.ts` → `packages/rate-limiter/src/rate-limiter/rate-limiter.ts`
- [ ] Update imports to use `@shift-tracker/cache`
- [ ] Create `packages/rate-limiter/src/index.ts` with exports
- [ ] Commit

## Task 9: Move rate-limiter test to packages/rate-limiter/test/rate-limiter/

- [ ] Copy `apps/api/src/common/rate-limit/rate-limiter.service.spec.ts` → `packages/rate-limiter/test/rate-limiter/rate-limiter.spec.ts`
- [ ] Update imports to use new paths
- [ ] Verify tests pass
- [ ] Commit

## Task 10: Update apps/api imports to use @shift-tracker packages

- [ ] Update `apps/api/src/app.module.ts` to import CacheModule from `@shift-tracker/cache`
- [ ] Update `apps/api/src/feature-flags/feature-flag.service.ts` to import from `@shift-tracker/cache`
- [ ] Verify app builds
- [ ] Commit

## Task 11: Remove old directories from apps/api/src/common

- [ ] Delete `apps/api/src/common/cache/`
- [ ] Delete `apps/api/src/common/rate-limit/`
- [ ] Commit cleanup

## Task 12: Verify full integration

- [ ] Run all tests pass
- [ ] Verify app builds
- [ ] Check no direct Redis imports outside packages
- [ ] Verify git log

