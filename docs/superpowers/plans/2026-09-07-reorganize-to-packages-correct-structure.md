# Reorganize Services to Packages (Correct Nested Structure) Plan

**Goal:** Move cache and rate-limiter services to reusable packages with tests co-located in each service folder.

**Structure:**
```
packages/cache/src/
  redis/
    redis.service.ts
    test/redis.service.spec.ts
  feature-flag-cache/
    feature-flag-cache.service.ts
    test/feature-flag-cache.service.spec.ts
  rate-limit-cache/
    rate-limit-cache.service.ts
    test/rate-limit-cache.service.spec.ts
  cache.module.ts
  index.ts

packages/rate-limiter/src/
  rate-limiter/
    rate-limiter.service.ts
    test/rate-limiter.service.spec.ts
  index.ts
```

---

## Task 1: Scaffold packages/cache with package.json, tsconfig.json, jest.config.js

- [ ] Create directory structure with src/ only
- [ ] Create package.json, tsconfig.json, jest.config.js
- [ ] Commit scaffolding

## Task 2: Create service folders and move files

- [ ] Create `src/redis/` folder, move redis.service.ts there
- [ ] Create `src/feature-flag-cache/` folder, move feature-flag-cache.service.ts there
- [ ] Create `src/rate-limit-cache/` folder, move rate-limit-cache.service.ts there
- [ ] Create `src/cache.module.ts`
- [ ] Create `src/index.ts` with exports
- [ ] Update imports in cache.module.ts
- [ ] Commit

## Task 3: Move tests into test/ subfolders

- [ ] Create `redis/test/` and move redis.service.spec.ts there
- [ ] Create `feature-flag-cache/test/` and move feature-flag-cache.service.spec.ts there
- [ ] Create `rate-limit-cache/test/` and move rate-limit-cache.service.spec.ts there
- [ ] Update test imports to reference `../redis.service.ts` etc
- [ ] Verify 32 tests pass
- [ ] Commit

## Task 4: Create packages/rate-limiter

- [ ] Scaffold with package.json, tsconfig.json, jest.config.js
- [ ] Create `src/rate-limiter/` folder
- [ ] Move rate-limiter.service.ts to `src/rate-limiter/rate-limiter.service.ts`
- [ ] Create `src/rate-limiter/test/rate-limiter.service.spec.ts`
- [ ] Update imports to use @shift-tracker/cache
- [ ] Create `src/index.ts` with exports
- [ ] Verify 8 tests pass
- [ ] Commit

## Task 5: Update apps/api imports to packages

- [ ] Update app.module.ts to import CacheModule from @shift-tracker/cache
- [ ] Update feature-flag.service.ts to import from @shift-tracker/cache
- [ ] Verify app builds
- [ ] Commit

## Task 6: Remove old directories from apps/api/src/common

- [ ] Delete apps/api/src/common/cache/
- [ ] Delete apps/api/src/common/rate-limit/
- [ ] Commit cleanup

## Task 7: Final verification

- [ ] Run all tests pass
- [ ] Verify app builds
- [ ] Check git log for all commits
