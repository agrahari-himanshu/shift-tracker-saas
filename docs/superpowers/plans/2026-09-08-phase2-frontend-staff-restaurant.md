# Phase 2 Frontend: Staff & Restaurant Management UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build staff and restaurant management pages in web-admin with pure components, Views, custom hooks, and forms following TDD §5 layering and FDD §9.2 constate patterns.

**Architecture:**
- **Pure Components:** Render-only, no hooks/context (StaffCard, StaffTable, RestaurantCard, RestaurantTable)
- **Views:** Compose pure components + exactly one composed hook + local UI state via useDisclosure (StaffManagementView, RestaurantManagementView)
- **Hooks:** Raw contexts + composed hooks with fetch-on-mount + WS refetch + optimistic updates per TDD §4.2
- **Pages:** Route-level, guard + layout, no business logic (StaffManagementPage, RestaurantManagementPage)
- **Forms:** zod schemas, plaintext PIN to backend (no client hashing per §9 constraint)

**Tech Stack:** React 19, MUI, styled-components, react-hook-form, zod, constate, DataTable from packages/ui

**Spec:** `docs/FEATURE_DESIGN.md` §6 (Staff), `docs/TDD/FRONTEND_TECHNICAL_DESIGN.md` §3–§5 (pure/View/Page), §4.2 (constate hooks), §6 (styling), §9 (forms)

## Global Constraints

- No pure component reads context or fetches data (TDD §5)
- All API calls through `services/` layer only (FDD §9.1, TDD §2)
- Pure components wrapped in `React.memo` (TDD §6)
- No hardcoded colors/spacing/fonts — use `theme.palette`/`theme.spacing`/`theme.typography` (TDD §6, Marine Design System)
- No inline `sx` props — all styling in `.styles.ts` via `styled()` (TDD §6)
- `$`-prefixed transient props for style-only attrs (TDD §6)
- PIN stays plaintext in form, sent plaintext to backend (constraint given)
- `staff.updated` WS event triggers refetch in `useStaffManagement` (TDD §4.2 table)
- Tests use mocked `packages/api-client` + constate test-provider wrapper (TDD §8)
- Every file: `.tsx`, `.styles.ts`, `.test.tsx`, `.stories.tsx` (where applicable), `index.ts` (TDD §5.1)

## File Structure Overview

```
apps/web-admin/src/
├── services/
│   ├── staffService.ts          [NEW] HTTP wrapper for staff endpoints
│   ├── restaurantService.ts     [NEW] HTTP wrapper for restaurant endpoints
├── contexts/
│   ├── StaffContext.tsx         [NEW] Raw constate context for staff list state
│   ├── RestaurantContext.tsx    [NEW] Raw constate context for restaurant state
├── hooks/
│   ├── useStaffManagement.ts    [NEW] Composed hook: CRUD + WS refetch + optimistic updates
│   ├── useStaffManagement.test.tsx
│   ├── useRestaurantManagement.ts [NEW] Composed hook: CRUD for restaurants
│   ├── useRestaurantManagement.test.tsx
├── components/
│   ├── StaffCard/{StaffCard.tsx, .styles.ts, .test.tsx, .stories.tsx, index.ts}
│   ├── StaffTable/{StaffTable.tsx, .styles.ts, .test.tsx, .stories.tsx, index.ts}
│   ├── RestaurantCard/{RestaurantCard.tsx, .styles.ts, .test.tsx, .stories.tsx, index.ts}
│   ├── RestaurantTable/{RestaurantTable.tsx, .styles.ts, .test.tsx, .stories.tsx, index.ts}
│   ├── StaffForm/{StaffForm.tsx, .styles.ts, .test.tsx, .stories.tsx, index.ts}
│   ├── RestaurantForm/{RestaurantForm.tsx, .styles.ts, .test.tsx, .stories.tsx, index.ts}
├── views/
│   ├── StaffManagementView.tsx, StaffManagementView.test.tsx
│   ├── RestaurantManagementView.tsx, RestaurantManagementView.test.tsx
├── pages/
│   ├── StaffManagementPage/{StaffManagementPage.tsx, .test.tsx, index.ts}
│   ├── RestaurantManagementPage/{RestaurantManagementPage.tsx, .test.tsx, index.ts}
├── App.tsx  [MODIFY] Add routes for new pages
```

## Task Breakdown

### Task 1: Staff API Service
Create `apps/web-admin/src/services/staffService.ts` — methods: `listStaff(restaurantId)`, `createStaff(restaurantId, data)`, `updateStaff(restaurantId, staffId, data)`, `deleteStaff(restaurantId, staffId)`, calling `apiClient.get/post/patch/delete` against `/restaurants/${restaurantId}/staff[...]`. Commit: "feat(web-admin): add staff API service".

### Task 2: Restaurant API Service
Create `apps/web-admin/src/services/restaurantService.ts` — methods: `listRestaurants(companyId)`, `createRestaurant(companyId, data)`, `updateRestaurant(companyId, restaurantId, data)`, `deleteRestaurant(companyId, restaurantId)` against `/companies/${companyId}/restaurants[...]`. Commit: "feat(web-admin): add restaurant API service".

### Task 3: StaffContext (raw constate)
Create `apps/web-admin/src/contexts/StaffContext.tsx` using `constate`'s `createContainer`: state `{ staffList, setStaffList, isLoading, setIsLoading }`. Export `[useStaffContext, StaffProvider]`. Commit: "feat(web-admin): add StaffContext raw constate container".

### Task 4: RestaurantContext (raw constate)
Same pattern as Task 3 for `restaurantList`. Commit: "feat(web-admin): add RestaurantContext raw constate container".

### Task 5: useStaffManagement composed hook
Write test first (`useStaffManagement.test.tsx`) mocking `staffService`: verifies fetch-on-mount, `createStaff()` refetches, `deleteStaff()` optimistically removes then refetches (reverts on error). Then implement `useStaffManagement(restaurantId)` in `apps/web-admin/src/hooks/useStaffManagement.ts` consuming `useStaffContext` + `staffService`, exposing `{ staffList, isLoading, createStaff, updateStaff, deleteStaff }`. Commit: "feat(web-admin): add useStaffManagement composed hook with fetch + CRUD".

### Task 6: useRestaurantManagement composed hook
Same TDD pattern as Task 5 for restaurants via `useRestaurantContext` + `restaurantService`. Commit: "feat(web-admin): add useRestaurantManagement composed hook".

### Task 7: StaffCard pure component
Test-first: renders `staff.name` + `weeklyHourCap`, `onEdit(id)`/`onDelete(id)` callbacks fire on button click. Implement with MUI `Button`/`Typography`, styled via `.styles.ts` (`Root`, `Header`, `NameBox`, `HourCapBox`, `ActionButtons` — all `styled()` off theme tokens). Wrap in `memo`. Add `.stories.tsx` (Default, WithoutHourCap) + `index.ts`. Commit: "feat(web-admin): add StaffCard pure component".

### Task 8: StaffTable pure component
Test-first: renders rows, loading spinner state, empty state ("No staff members yet"). Implement using `DataTable` from `@shift-tracker/ui/components/DataTable`, columns: name, weeklyHourCap, actions (edit/delete). Wrap in `memo`. Add stories + index. Commit: "feat(web-admin): add StaffTable pure component".

### Task 9: RestaurantCard & RestaurantTable pure components
Same patterns as Tasks 7–8 but for restaurant fields (name, address, timezone). Commit: "feat(web-admin): add RestaurantCard and RestaurantTable pure components".

### Task 10: StaffForm pure component
zod schema: `{ name: string().min(1), pin: string().min(4), weeklyHourCap: coerce.number().positive().optional() }`. Test-first: renders fields, submits with correct shape, shows validation error on empty name. Implement using `useFormValidationState` (react-hook-form + zod wrapper from `packages/ui/hooks`) + `TextField` from `packages/ui`. PIN field has `helperText`: "PIN is sent plaintext to backend and hashed there." Commit: "feat(web-admin): add StaffForm pure component with zod validation — PIN plaintext to backend per constraint."

### Task 11: RestaurantForm pure component
Same pattern, fields: name, address, timezone. Commit: "feat(web-admin): add RestaurantForm pure component with zod validation".

### Task 12: StaffManagementView
Test-first (mock `useStaffManagement`): renders table, "Add Staff" button opens form dialog. Implement: composes `useStaffManagement(restaurantId)` + `useDisclosure()` (dialog open/close) + `StaffTable` + `StaffForm` in a MUI `Dialog`. Handles edit (prefill form) vs. create (blank form) via local `editingStaffId` state. Commit: "feat(web-admin): add StaffManagementView with table + form dialog".

### Task 13: RestaurantManagementView
Same pattern as Task 12 for restaurants. Commit: "feat(web-admin): add RestaurantManagementView with table + form dialog".

### Task 14: StaffManagementPage
Route: `/restaurants/:restaurantId/staff`. Reads `restaurantId` from `useParams`, gates via `useRequireRole(['OWNER','MANAGER'], restaurantId)`, wraps `StaffManagementView` in `StaffProvider` + `AdminShellView`. Returns `null` if not allowed/no id. Commit: "feat(web-admin): add StaffManagementPage with route guard — Route: /restaurants/:restaurantId/staff (OWNER/MANAGER-only)".

### Task 15: RestaurantManagementPage
Route: `/companies/:companyId/restaurants`, OWNER-only via `useRequireRole(['OWNER'])`. Same pattern. Commit: "feat(web-admin): add RestaurantManagementPage with route guard".

### Task 16: Wire routes in App.tsx
Read existing `App.tsx`, add lazy imports for both new pages, add both routes to the router config. Commit: "feat(web-admin): wire Staff and Restaurant Management routes".

### Task 17: Verify build & tests
Run `pnpm typecheck`, `pnpm test --filter=web-admin`, `pnpm build --filter=web-admin`. All must pass/succeed.

## Spec Coverage Checklist
- [x] Pure components — no context, no API calls
- [x] Forms — zod schemas, PIN plaintext to backend
- [x] Views — compose pure components + one hook + local UI state
- [x] Hooks — fetch on mount + CRUD + optimistic updates
- [x] Raw contexts — constate containers
- [x] API services — single scoped layer
- [x] Pages — route guards, no business logic
- [x] Routes wired in App.tsx
- [x] Styling — themed, no inline sx
- [x] Tests — unit tests with mocked services
- [x] File sets complete per component
- [x] No cross-layer imports

## Notes for Executor
1. **Commit discipline:** one commit per task.
2. **PIN handling:** plaintext in request payload; backend hashes. Never hash client-side.
3. **DataTable integration:** shared component from `packages/ui` — if missing/not exported, flag it rather than stub around it.
4. **Mocking pattern:** `vi.mock('../services/staffService')` in hook/view tests.
5. **useFormValidationState:** should already exist in `packages/ui/hooks` per frontend TDD §4.1 — if missing, flag as a blocker, don't invent a parallel implementation.
6. **Theme access:** all `.styles.ts` via `styled()` callback using `theme.palette`/`theme.spacing()`/`theme.typography.*` — never hardcoded.
7. **Optimistic updates:** `deleteStaff` removes the row immediately, then refetches to confirm; reverts (refetches) on error.
8. **Testing contexts:** hook tests wrap `renderHook` in the raw context's `Provider`.
