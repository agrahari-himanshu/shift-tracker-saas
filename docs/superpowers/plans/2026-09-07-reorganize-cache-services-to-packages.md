# Reorganize Cache Services to Packages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move cache and rate-limiter services from `apps/api/src/common/` to reusable packages (`packages/cache-service`, `packages/rate-limiter`) following monorepo conventions with `src/` and `test/` subdirectories.

**Architecture:** Cache services are pure utility layer suitable for reuse across multiple backend servers. Extract into `packages/cache-service` (provides Redis wrapper + domain caches) and `packages/rate-limiter` (depends on cache-service). Organize each package with `src/` for source, `test/` for specs, standard `package.json` and `tsconfig.json`. Update all imports across the monorepo.

**Tech Stack:** NestJS, TypeScript, pnpm workspaces

**Spec:** User requirement to follow monorepo structure: pure reusable code → packages, tests in dedicated `test/` subfolder.

## Global Constraints

- Maintain identical functionality; only reorganize structure
- All existing tests must pass after refactoring
- Import paths must be updated everywhere they're used
- Create proper `package.json` with dependencies for each package
- Update pnpm workspace configuration if needed

---

## File Structure

### New files to create:

**packages/cache-service:**
- `package.json` — npm package definition
- `tsconfig.json` — TypeScript config
- `src/redis.service.ts` — Base Redis service
- `src/feature-flag-cache.service.ts` — Feature flag caching
- `src/rate-limit-cache.service.ts` — Rate limit caching
- `src/cache.module.ts` — NestJS module
- `src/index.ts` — Public exports
- `test/redis.service.spec.ts` — Redis service tests
- `test/feature-flag-cache.service.spec.ts` — Feature flag cache tests
- `test/rate-limit-cache.service.spec.ts` — Rate limit cache tests

**packages/rate-limiter:**
- `package.json` — npm package definition
- `tsconfig.json` — TypeScript config
- `src/rate-limiter.service.ts` — Rate limiter service
- `src/index.ts` — Public exports
- `test/rate-limiter.service.spec.ts` — Rate limiter tests

### Files to modify:

- `apps/api/src/app.module.ts` — Import CacheModule from package
- `apps/api/src/feature-flags/feature-flag.service.ts` — Import from package
- `apps/api/src/common/rate-limit/rate-limiter.service.ts` — Will be moved (or delete if fully moved)
- `pnpm-workspace.yaml` — Add new packages if needed
- Delete: `apps/api/src/common/cache/` directory (entire folder)
- Delete: `apps/api/src/common/rate-limit/` directory (entire folder)

---

## Task 1: Create packages/cache-service Structure

**Files:**
- Create: `packages/cache-service/package.json`
- Create: `packages/cache-service/tsconfig.json`

**Interfaces:**
- Produces: Standard npm package with proper dependencies and TypeScript configuration

- [ ] **Step 1: Create package.json for cache-service**

```json
{
  "name": "@shift-tracker/cache-service",
  "version": "1.0.0",
  "description": "Reusable Redis and caching services for Shift Tracker",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "test": "jest",
    "test:watch": "jest --watch"
  },
  "dependencies": {
    "@nestjs/common": "^10.4.22",
    "@nestjs/config": "^3.2.3",
    "ioredis": "^5.3.7",
    "typescript": "^5.5.4"
  },
  "devDependencies": {
    "@types/jest": "^29.5.12",
    "jest": "^29.7.0",
    "ts-jest": "^29.1.2"
  }
}
```

- [ ] **Step 2: Create tsconfig.json for cache-service**

```json
{
  "extends": "../../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "test"]
}
```

- [ ] **Step 3: Create jest.config.js for cache-service**

```javascript
module.exports = {
  displayName: 'cache-service',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.json',
      },
    ],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  coverageDirectory: '../../coverage/packages/cache-service',
  rootDir: '.',
  testMatch: ['<rootDir>/test/**/*.spec.ts'],
};
```

- [ ] **Step 4: Verify directory structure**

Run: `mkdir -p /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/packages/cache-service/{src,test}`

Expected: Directories created

- [ ] **Step 5: Commit**

```bash
git add packages/cache-service/package.json packages/cache-service/tsconfig.json packages/cache-service/jest.config.js
git commit -m "feat: scaffold packages/cache-service with npm and TypeScript config

Create package structure with proper dependencies (nestjs, ioredis) and
TypeScript configuration for reusable cache services.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Move Cache Service Files to packages/cache-service/src

**Files:**
- Create: `packages/cache-service/src/redis.service.ts`
- Create: `packages/cache-service/src/feature-flag-cache.service.ts`
- Create: `packages/cache-service/src/rate-limit-cache.service.ts`
- Create: `packages/cache-service/src/cache.module.ts`

**Interfaces:**
- Consumes: Existing source files from `apps/api/src/common/cache/`
- Produces: Same services, same exports, new location

- [ ] **Step 1: Copy redis.service.ts to packages**

Copy from `apps/api/src/common/cache/redis.service.ts` to `packages/cache-service/src/redis.service.ts`. No changes needed.

- [ ] **Step 2: Copy feature-flag-cache.service.ts to packages**

Copy from `apps/api/src/common/cache/feature-flag-cache.service.ts` to `packages/cache-service/src/feature-flag-cache.service.ts`. No changes needed.

- [ ] **Step 3: Copy rate-limit-cache.service.ts to packages**

Copy from `apps/api/src/common/cache/rate-limit-cache.service.ts` to `packages/cache-service/src/rate-limit-cache.service.ts`. No changes needed.

- [ ] **Step 4: Copy cache.module.ts to packages and update imports**

Copy from `apps/api/src/common/cache/cache.module.ts` to `packages/cache-service/src/cache.module.ts`.

Update imports within the module:

```typescript
// OLD:
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { RedisService, REDIS_CLIENT } from './redis.service';
import { FeatureFlagCacheService } from './feature-flag-cache.service';
import { RateLimitCacheService } from './rate-limit-cache.service';

// NEW: (same, no change needed since they're in same directory now)
```

- [ ] **Step 5: Create index.ts to export public API**

```typescript
// packages/cache-service/src/index.ts
export { RedisService, REDIS_CLIENT } from './redis.service';
export { FeatureFlagCacheService } from './feature-flag-cache.service';
export { RateLimitCacheService } from './rate-limit-cache.service';
export { CacheModule } from './cache.module';
```

- [ ] **Step 6: Verify files are in place**

Run: `ls packages/cache-service/src/`

Expected: redis.service.ts, feature-flag-cache.service.ts, rate-limit-cache.service.ts, cache.module.ts, index.ts

- [ ] **Step 7: Commit**

```bash
git add packages/cache-service/src/
git commit -m "feat: move cache services to packages/cache-service/src

Migrate redis.service, feature-flag-cache-service, rate-limit-cache-service,
and cache.module from apps/api/src/common/cache to new reusable package.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Move Cache Service Tests to packages/cache-service/test

**Files:**
- Create: `packages/cache-service/test/redis.service.spec.ts`
- Create: `packages/cache-service/test/feature-flag-cache.service.spec.ts`
- Create: `packages/cache-service/test/rate-limit-cache.service.spec.ts`

**Interfaces:**
- Consumes: Existing test files from `apps/api/src/common/cache/`
- Produces: Identical tests, new location

- [ ] **Step 1: Copy all test files to packages/cache-service/test**

Copy the three .spec.ts files from `apps/api/src/common/cache/` to `packages/cache-service/test/`. No changes needed to test content.

- [ ] **Step 2: Verify tests pass**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm -F @shift-tracker/cache-service test 2>&1 | tail -15`

Expected: 32 tests pass

- [ ] **Step 3: Commit**

```bash
git add packages/cache-service/test/
git commit -m "feat: move cache service tests to packages/cache-service/test

Reorganize test files into dedicated test/ subfolder following monorepo conventions.
All 32 tests pass.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Create packages/rate-limiter Structure and Move Service

**Files:**
- Create: `packages/rate-limiter/package.json`
- Create: `packages/rate-limiter/tsconfig.json`
- Create: `packages/rate-limiter/jest.config.js`
- Create: `packages/rate-limiter/src/rate-limiter.service.ts`
- Create: `packages/rate-limiter/src/index.ts`
- Create: `packages/rate-limiter/test/rate-limiter.service.spec.ts`

**Interfaces:**
- Consumes: Existing rate-limiter.service.ts and spec from apps/api/src/common/rate-limit/
- Produces: rate-limiter package with RateLimiterService

- [ ] **Step 1: Create package.json for rate-limiter**

```json
{
  "name": "@shift-tracker/rate-limiter",
  "version": "1.0.0",
  "description": "Rate limiter service using Redis",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "test": "jest",
    "test:watch": "jest --watch"
  },
  "dependencies": {
    "@nestjs/common": "^10.4.22",
    "@shift-tracker/cache-service": "^1.0.0",
    "typescript": "^5.5.4"
  },
  "devDependencies": {
    "@types/jest": "^29.5.12",
    "jest": "^29.7.0",
    "ts-jest": "^29.1.2"
  }
}
```

- [ ] **Step 2: Create tsconfig.json and jest.config.js**

(Same pattern as cache-service, adjust displayName to 'rate-limiter')

- [ ] **Step 3: Create directory structure**

Run: `mkdir -p /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/packages/rate-limiter/{src,test}`

- [ ] **Step 4: Move rate-limiter.service.ts**

Copy from `apps/api/src/common/rate-limit/rate-limiter.service.ts` to `packages/rate-limiter/src/rate-limiter.service.ts`.

Update import:

```typescript
// OLD:
import { RateLimitCacheService } from '../cache/rate-limit-cache.service';

// NEW:
import { RateLimitCacheService } from '@shift-tracker/cache-service';
```

- [ ] **Step 5: Create index.ts**

```typescript
// packages/rate-limiter/src/index.ts
export { RateLimiterService, RateLimitExceededException } from './rate-limiter.service';
```

- [ ] **Step 6: Move test file and update imports**

Copy from `apps/api/src/common/rate-limit/rate-limiter.service.spec.ts` to `packages/rate-limiter/test/rate-limiter.service.spec.ts`.

Update import:

```typescript
// OLD:
import { RateLimitCacheService } from '../cache/rate-limit-cache.service';

// NEW:
import { RateLimitCacheService } from '@shift-tracker/cache-service';
```

- [ ] **Step 7: Verify tests pass**

Run: `cd /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas && pnpm -F @shift-tracker/rate-limiter test 2>&1 | tail -15`

Expected: 8 tests pass

- [ ] **Step 8: Commit**

```bash
git add packages/rate-limiter/
git commit -m "feat: create packages/rate-limiter with RateLimiterService

Scaffold new package and move rate-limiter service with tests to dedicated
test/ subfolder. Depends on @shift-tracker/cache-service. All 8 tests pass.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Update apps/api/src Imports to Use New Packages

**Files:**
- Modify: `apps/api/src/app.module.ts`
- Modify: `apps/api/src/feature-flags/feature-flag.service.ts`
- Modify: `apps/api/src/common/rate-limit/rate-limiter.service.ts` (or delete entire rate-limit folder)

**Interfaces:**
- Consumes: New package exports from @shift-tracker/cache-service and @shift-tracker/rate-limiter
- Produces: Updated imports, same functionality

- [ ] **Step 1: Update app.module.ts**

```typescript
// OLD:
import { CacheModule } from './common/cache/cache.module';

// NEW:
import { CacheModule } from '@shift-tracker/cache-service';
```

(Rest of the file stays the same)

- [ ] **Step 2: Update feature-flag.service.ts**

```typescript
// OLD:
import { FeatureFlagCacheService } from '../common/cache/feature-flag-cache.service';

// NEW:
import { FeatureFlagCacheService } from '@shift-tracker/cache-service';
```

- [ ] **Step 3: Verify app builds**

Run: `pnpm -F @shift-tracker/api build 2>&1 | grep -E "error|Error" | head -5`

Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/app.module.ts apps/api/src/feature-flags/feature-flag.service.ts
git commit -m "refactor: update apps/api imports to use @shift-tracker packages

Replace local imports from apps/api/src/common with imports from
@shift-tracker/cache-service and @shift-tracker/rate-limiter packages.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Remove Old Cache and Rate-Limit Directories from apps/api/src/common

**Files:**
- Delete: `apps/api/src/common/cache/` (entire directory)
- Delete: `apps/api/src/common/rate-limit/` (entire directory)

**Interfaces:**
- Consumes: Nothing new
- Produces: Cleaned up directory structure

- [ ] **Step 1: Remove old cache directory**

Run: `rm -rf /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/apps/api/src/common/cache`

- [ ] **Step 2: Remove old rate-limit directory**

Run: `rm -rf /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/apps/api/src/common/rate-limit`

- [ ] **Step 3: Verify directories are gone**

Run: `ls /Users/himanshu.agrahari/Desktop/GithubExploration/shift-tracker-saas/apps/api/src/common/ | grep -E "cache|rate"` 

Expected: No output (no directories found)

- [ ] **Step 4: Commit (cleanup)**

```bash
git add -A
git commit -m "refactor: remove old cache and rate-limit directories from apps/api/src/common

Clean up after migration to packages/cache-service and packages/rate-limiter.
Old directories no longer needed.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Run Full Test Suite and Verify Integration

**Files:**
- No new files
- Verify: All tests pass after refactoring

**Interfaces:**
- Consumes: New package structure and updated imports
- Produces: Green test suite, app builds successfully

- [ ] **Step 1: Run cache-service tests**

Run: `pnpm -F @shift-tracker/cache-service test 2>&1 | tail -10`

Expected: 32 tests pass (redis, feature-flag-cache, rate-limit-cache)

- [ ] **Step 2: Run rate-limiter tests**

Run: `pnpm -F @shift-tracker/rate-limiter test 2>&1 | tail -10`

Expected: 8 tests pass

- [ ] **Step 3: Run feature-flag tests in apps/api**

Run: `pnpm -F @shift-tracker/api test feature-flag.service.spec.ts 2>&1 | tail -10`

Expected: 5 tests pass

- [ ] **Step 4: Verify apps/api builds**

Run: `pnpm -F @shift-tracker/api build 2>&1 | tail -3`

Expected: Build succeeds

- [ ] **Step 5: Check git log for all commits**

Run: `git log --oneline -15 | head -10`

Expected: Shows all refactoring commits

- [ ] **Step 6: Commit verification summary (optional)**

```bash
# Already committed above, but verify state:
git status
# Expected: nothing to commit, working tree clean
```

---

## Self-Review Checklist

✅ **Spec coverage:**
- ✅ Cache services moved to packages/cache-service (Task 2-3)
- ✅ Rate-limiter moved to packages/rate-limiter (Task 4)
- ✅ Tests organized in test/ subdirectories (Task 3, 4)
- ✅ All imports updated in apps/api (Task 5)
- ✅ Old directories removed (Task 6)
- ✅ Integration verified (Task 7)

✅ **Placeholder scan:** No TBD/TODO — all code is complete with actual implementations

✅ **Type consistency:** 
- CacheModule exported correctly from both old and new locations
- RateLimiterService properly depends on RateLimitCacheService from new package
- All service signatures unchanged

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-09-07-reorganize-cache-services-to-packages.md`. Two execution options:

**1. Subagent-Driven (recommended)** - Fresh subagent per task, review between tasks

**2. Inline Execution** - Execute tasks in this session using executing-plans

**Which approach?**
