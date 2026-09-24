# Shift Tracker SaaS — Frontend Technical Design Document

Status: Draft v1 (pending review)
Source spec: [`FEATURE_DESIGN.md`](../FEATURE_DESIGN.md) (FDD) §9 (Frontend Architecture). Sibling document: [`TECHNICAL_DESIGN.md`](./TECHNICAL_DESIGN.md) (backend TDD) — this document assumes that one's API surface (§5), response DTOs (§13), and WebSocket event catalog (§10) as given, and designs the component/hook/view/page layer that consumes them.

## 1. Purpose & Scope

FDD §9 fixes the product-level frontend decisions: three separate apps (`web-kiosk`, `web-admin`, `web-platform`), `constate`-based raw-context + composed-hook state layering, and MUI + the Marine Design System for visual tokens. This document decides everything below that: which components are pure and shared vs. app-specific, which hooks are pure vs. side-effect-owning, the concrete three-layer composition pattern that turns a hook + components into a routed page, and the conventions (styling, file-set, memoization) that keep three separately-built apps looking and behaving like one product built by one team, at a scale where a new engineer can predict where any given piece of logic lives without asking.

**What "performance-agnostic" means in this document (§7):** a pure component's correctness must not depend on dataset size — a `DataTable` that's correct for 10 rows and correct for 10,000 rows is the same component with the same props contract; performance techniques (virtualization, memoization boundaries) are opt-in enhancements layered on by the *caller*, never baked into the primitive's API in a way that would require call sites to change when a customer's data grows.

## 2. Directory Structure

```
apps/
  web-kiosk/src/
    components/          # kiosk-specific pure components (PinPad, ClockActionButton)
    views/                # KioskPunchView, StaffPickerView
    pages/                # route-level: KioskPage (the only page — kiosk is single-purpose)
    contexts/             # DeviceContext, StaffContext (subset relevant to kiosk)
    hooks/                # useTimeTracking (composed)
    services/             # thin packages/api-client + WS wrappers
  web-admin/src/
    components/  views/  pages/  contexts/  hooks/  services/   # same five-layer shape
  web-platform/src/
    components/  views/  pages/  contexts/  hooks/  services/

packages/
  ui/
    src/components/       # shared pure components (Button, DataTable, StatTile, ConfirmDialog, ...)
    src/hooks/             # shared pure hooks (usePagination, useDisclosure, useDebouncedValue, ...)
    src/theme/              # Marine Design System → MUI theme (FDD §9.3)
  types/                   # DTOs, shared with backend TDD §13
  api-client/               # OpenAPI-generated HTTP client + WS client wrapper
```

Every app has the same five directories (`components/views/pages/contexts/hooks/services`) — an engineer who's worked in `web-admin` can navigate `web-platform` without a tour. `services/` is the only layer allowed to import `packages/api-client`; this extends the FDD §12 rule ("no hook/component imports Firebase or a repository directly") to its SaaS-era equivalent — no hook/component imports `packages/api-client` directly.

## 3. Pure Component Taxonomy

"Pure" here means: props in, JSX out — no context reads, no data fetching, no direct `packages/api-client` calls, no side effects beyond calling a callback prop. This is what makes a component Storybook-isolatable and trivially testable, and it's a stricter bar than "presentational" in some codebases — a component that reads `useAuthContext()` for a role check is not pure by this definition, that check belongs in the View or Page layer.

### 3.1 Shared (`packages/ui`) — used by 2+ apps

| Component | Rationale |
|---|---|
| `DataTable<T>` | Generic sortable/paginated table; rows/columns/callbacks as props. Backs the legacy `StaffManager`, `TimeLogsEditor`, and web-platform's company/audit-log lists — one implementation, not three. |
| `ConfirmDialog` | Every destructive action (revoke device, delete staff, suspend company) needs the same "are you sure" contract. |
| `StatTile` | KPI display (dashboards §6 of FDD roadmap, phase 6 reporting). |
| `StatusBadge` | Generic label+color chip; app-specific badge components (§3.2) configure it, they don't reimplement it. |
| `EmptyState` | Consistent "nothing here yet" treatment across every list in every app. |
| `AppShell` (+ `NavRail`, `TopBar`) | Layout skeleton shared by `web-admin`/`web-platform` (kiosk has no shell — it's one full-bleed view). |
| `ToastHost` | Notification surface, driven by a shared `useToast` pure hook (§4.1). |
| `FormField` family (`TextField`, `SearchField`, `SelectField`, `DateField`) | Wraps MUI + `react-hook-form`'s `Controller` once, so every form in every app gets the same label/error/helper-text layout for free. `SearchField` is the exception that isn't `Controller`-driven — it's `DataTableFilterBar`'s `kind: 'search'` input (§7.2), sharing the family's value/onChange contract but adding a leading search icon and a conditional trailing clear action. |

### 3.2 `web-admin`-specific

| Component | Backs (legacy → FDD mapping) |
|---|---|
| `StaffCard` / `StaffTable` row renderer | `StaffManager` |
| `ShiftBlock`, `WeeklyCalendarGrid` | `ScheduleManager` — `WeeklyCalendarGrid` takes `shifts: ShiftResponseDto[]` and lays them out; it does not know how shifts were fetched or whether they're AI-generated drafts, that's a prop (`shift.source`) rendered via `ShiftSourceBadge` |
| `TimeLogRow` | `TimeLogsEditor` — renders `paidMinutes`/`breakMinutes` and a tooltip over `adjustmentPolicySnapshot` (backend TDD §8) so a manager can see *why* a number is what it is, inline, without leaving the row |
| `DeviceCard` | `DeviceManager` — shows enrollment/last-seen/revoke action; revocation itself is a callback prop, the component doesn't call the API |
| `PayrollPolicyForm` | New (FDD §6) — company/restaurant scope toggle + rounding/grace/auto-deduct fields, built from the shared `FormField` family |
| `EnrollmentCodeDisplay` | New (FDD §7.3) — large-digit code + live countdown (via `useCountdown`, §4.1) |
| `TeamMemberRow` | New (FDD §7.4, resolves gap flagged in review) — co-owner/manager row with a revoke action; revocation itself is a callback prop (mirrors `DeviceCard`'s pattern above), the component doesn't call the API directly |

### 3.3 `web-kiosk`-specific

| Component | Notes |
|---|---|
| `PinPad` | Pure numeric keypad; emits digits via callback, holds no PIN state itself (state lives in the View, so a wrong-PIN shake animation and a cleared field are View concerns) |
| `ClockActionButton` | Single button whose label/color is derived from a `status` prop (`CLOCKED_OUT \| CLOCKED_IN \| ON_BREAK`) — the kiosk never has more than one valid next action, so this is one component with a status prop, not four buttons with conditional rendering |
| `StaffPickerTile` | Large-tap-target staff avatar/name tile, sized for tablet kiosk use per FDD §7.2 |

### 3.4 `web-platform`-specific

| Component | Notes |
|---|---|
| `CompanyRow` | Company list row + suspend/reinstate action callback |
| `FeatureFlagRow` | Catalog default + per-company override toggle, scoped so it can only ever render inside `web-platform` (FDD §5 — never rendered in `web-admin`) |
| `AuditLogEntryRow` | Renders one `AuditLog` row; a `metadata` JSON viewer is a shared `packages/ui` component (`JsonViewer`) reused here and nowhere else yet |

## 4. Pure Hook Taxonomy

Two categories, and the naming convention is the signal for which one a hook is:

- **Pure hooks** (`use*`, no data fetching, no subscriptions) — safe to call anywhere, testable with plain inputs via `renderHook`.
- **Domain-owning hooks** (raw `constate` contexts + composed hooks, FDD §9.2) — own side effects (fetch, WebSocket subscription), scoped to one app's context tree.

### 4.1 Pure hooks (`packages/ui/src/hooks`, shared)

| Hook | Signature | Used by |
|---|---|---|
| `usePagination` | `(totalCount: number, pageSize: number) => { page, setPage, pageCount, offset }` | `DataTable` consumers |
| `useSortableColumns` | `<T>(columns: ColumnDef<T>[], initialSort?: SortState) => { sortState, toggleSort, sortedRows }` | `DataTable` consumers |
| `useDisclosure` | `(initial?: boolean) => { isOpen, open, close, toggle }` | Every modal/dialog trigger |
| `useDebouncedValue` | `<T>(value: T, delayMs: number) => T` | Search inputs; also used to coalesce rapid-fire WS events (§7.4) before a context re-renders |
| `useCountdown` | `(expiresAt: Date | null) => { secondsRemaining, isExpired }` | `EnrollmentCodeDisplay`, kiosk PIN-lockout timer |
| `useToast` | `() => { show(message, variant) }` | Any component reporting a success/error toast, without prop-drilling a callback |
| `useBreakpoint` | `() => 'mobile' \| 'tablet' \| 'desktop'` | Kiosk layout decisions (tablet-first, per FDD §7.2) |
| `useFormValidationState` | `<Schema>(schema: ZodSchema<Schema>) => UseFormReturn<Schema>` | Every form — thin wrapper pinning `react-hook-form` to the `zodResolver` convention (§10) |

### 4.2 Domain-owning hooks (per FDD §9.2, given concrete shape here)

Raw contexts, one `constate` container per domain, each exposing state + the minimal setters a composed hook needs — not a full CRUD surface, since CRUD orchestration (optimistic update, refetch-on-WS-event) belongs one level up in the composed hook:

```typescript
// apps/web-admin/src/contexts/StaffContext.tsx
const [useStaffContext, StaffProvider] = createContainer(() => {
  const [staffList, setStaffList] = useState<StaffResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  return { staffList, setStaffList, isLoading, setIsLoading };
});
```

Which raw contexts subscribe to which realtime event (backend TDD §10) is fixed, not ad hoc per component:

| Context | Subscribes to (WS event) | 
|---|---|
| `StaffContext` | `staff.updated` |
| `ShiftContext` | `shift.published`, `schedule.ai_job.completed` |
| `TimeLogContext` | `timelog.updated`, `timelog.abandoned_alert`, `timelog.weekly_cap_alert` |
| `DeviceContext` | `device.revoked` |
| `RestaurantContext` | none (low-churn; reads `useAuthContext()` directly per FDD §9.2's one documented exception) |

*Revision note (2026-09-08, product-owner): `AuthContext` hydration source, made explicit here since backend code comments cited "frontend TDD §9" for this — §9 below is zod form validation, not this. `AuthContext`'s `user`/`memberships` are hydrated directly from the `POST /auth/signup` / `POST /auth/login` / `POST /auth/refresh` response body (backend TDD §6.7), not from a separate fetch — this is why `RestaurantContext` and every `useRequireRole` call above can assume `AuthContext` is populated the instant the login/signup call resolves, with no intermediate loading state for identity. See backend TDD §6.7 for the decision and rationale.*

*Added in review — two backend TDD §10 events had no documented consumer. `schedule.ai_job.completed` (payload `{ restaurantId, jobId, shiftCount }`) is the concrete mechanism behind FDD §8.5's "the client is notified via the same real-time gateway when the job completes": `ShiftContext` treats it as a second refetch trigger alongside `shift.published`, and `useShiftManagement` surfaces the completed job (via `useToast`, §4.1) so a manager knows a draft batch is ready to review/publish — it does not, by itself, refetch published shifts, since the batch is still a draft. `timelog.abandoned_alert` (payload `{ restaurantId, staffId, timeLogId }`) backs backend TDD §8.4's abandoned-shift alert — `TimeLogContext` triggers both a refetch (so the flagged row's state is current) and a persistent toast/banner (not an auto-dismissing one, since this represents a real unresolved operational problem, not a transient confirmation) so a manager notices it without having to be looking at the time-log list at that moment. `timelog.weekly_cap_alert` (backend TDD §8.5, added once that section resolved a gap in the same review pass) triggers only a refetch plus a normal auto-dismissing toast, not the persistent banner — a cap alert is informational (per §8.5, real hours are always paid regardless), not an unresolved operational problem the way an abandoned shift is, so it doesn't earn the same UI weight.*

Composed hooks (own the fetch-on-mount + WS-triggered-refetch + optimistic-update orchestration; this is where "business logic" actually lives):

| Hook | Owns |
|---|---|
| `useStaffManagement` | CRUD against `staff` service + `StaffContext` sync |
| `useRestaurantManagement` | CRUD against `restaurants` service |
| `useShiftManagement` | Manual shift CRUD + AI-batch review/publish (backend TDD §11) |
| `useTimeTracking` | Kiosk clock-in/out/break calls; the one composed hook shared verbatim between `web-admin` (for a manager manually correcting a punch) and `web-kiosk` |
| `useDeviceManagement` | New — enrollment-code generation, redemption polling, revoke |
| `usePayrollPolicy` | New — resolves+writes `PayrollAdjustmentPolicy` at company/restaurant scope (backend TDD §8.1) |
| `useFeatureFlagAdmin` | New, `web-platform`-only — catalog + override reads/writes (backend TDD §7) |
| `useReporting` | New — payroll report fetch (backend TDD §18.2) + dashboard summary counters; also owns the CSV download (§11 below), since that's a fetch-and-save action, not a navigation |
| `useTeamManagement` | New, resolves gap flagged in review — sends invites (backend TDD §6.4) and revokes `CompanyMembership`/`RestaurantManager` access (backend TDD §6.5); the one hook owning both directions of the same relationship, rather than an invite hook and a separate revoke hook that could drift |

## 5. View & Page Composition Pattern

Three layers, strict one-way dependency (Page → View → pure components; a pure component never imports a View or Page):

1. **Pure component** — dumb, reusable, no context.
2. **View** — composes pure components with exactly one composed hook (occasionally two, if a view genuinely spans two domains, e.g. a schedule view needing both `useShiftManagement` and `useStaffManagement`); owns *local UI state* the pure components need but the domain hook has no reason to know about (which row is being edited, which dialog is open — via `useDisclosure`).
3. **Page** — route-level. Reads route params, resolves which `Restaurant`/`Company` scope applies, renders the layout (`AppShell`) plus one or more Views, and owns the top-level `Suspense`/error boundary. Pages contain no business logic — if a Page file has an `if` statement that isn't a route guard, that logic belongs in a View or hook instead.

**Worked example — Staff Management, `web-admin`:**

```
StaffTable (pure, packages/ui DataTable configured with staff columns)
StaffFormDialog (pure, FormField family)
        │
        ▼
StaffManagementView.tsx
  const { staffList, createStaff, updateStaff } = useStaffManagement(restaurantId);
  const editDialog = useDisclosure();
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  → renders <StaffTable rows={staffList} onEditRow={id => { setEditingStaffId(id); editDialog.open(); }} />
    and <StaffFormDialog open={editDialog.isOpen} onSubmit={updateStaff} .../>
        │
        ▼
StaffManagementPage.tsx  — route: /restaurants/:restaurantId/staff
  const { restaurantId } = useParams();
  useRequireRole(['OWNER', 'MANAGER'], restaurantId);   // route guard, not business logic
  → <AppShell><StaffManagementView restaurantId={restaurantId} /></AppShell>
```

Nothing in `StaffTable` or `StaffFormDialog` knows a restaurant exists — they take rows and callbacks. Nothing in `StaffManagementPage` knows what a staff record looks like — it knows routes and roles. All staff-shape knowledge lives in the View and the hook it calls.

### 5.1 Scaffolding convention

New Views/Pages follow a generator (`pnpm gen:view <Name>`, `pnpm gen:page <Name>`, implemented via `plop` in Phase 0) that emits the file set below — this exists so "production SaaS grade" structure is the default output of a command, not something each engineer reconstructs by memory:

- View: `FeatureNameView.tsx`, `FeatureNameView.test.tsx`, `index.ts` (+ `.stories.tsx` only if the View is meaningfully demo-able behind a `withMockProviders` decorator — most aren't, since they're context-bound)
- Page: `FeatureNamePage.tsx`, `FeatureNamePage.test.tsx` (route-guard smoke test only), `index.ts`, plus a route-registration entry

## 6. Component File-Set & Styling Convention (elaborates FDD §9.3)

Per-component file set, unchanged from FDD §9.3, restated precisely because it's the rule being enforced, not just described:

```
StaffCard/
  StaffCard.tsx        # component logic + JSX
  StaffCard.styles.ts  # all styled() definitions
  StaffCard.test.tsx
  StaffCard.stories.tsx
  index.ts             # export { StaffCard } from './StaffCard'
```

```typescript
// StaffCard.styles.ts
export const Root = styled(Stack)<{ $isSelected?: boolean }>(({ theme, $isSelected }) => ({
  padding: theme.spacing(2),
  borderRadius: theme.shape.borderRadius,
  border: `1px solid ${$isSelected ? theme.palette.primary.main : theme.palette.divider}`,
  backgroundColor: $isSelected ? theme.palette.primary.light : theme.palette.background.paper,
}));

// StaffCard.tsx
export const StaffCard = memo(function StaffCard({ staff, isSelected, onSelect }: StaffCardProps) {
  return (
    <Root $isSelected={isSelected} onClick={() => onSelect(staff.id)}>
      <Typography variant="subtitle1">{staff.name}</Typography>
    </Root>
  );
});
```

**Rules, stated as rules so they're reviewable, not just "taste":**

- `styled(Box)` / `styled(Typography)` / `styled(Stack)` over raw `div`/`span`/`p` — every element in a `.tsx` file traces back to an MUI primitive.
- `$`-prefixed transient props for anything that affects styling but must not reach the DOM (MUI/`styled-components` strip `$`-prefixed props automatically) — a prop like `isSelected` passed unprefixed to a `styled()` component that renders a `<div>` leaks an invalid DOM attribute and triggers a React warning; this is a correctness rule, not a style preference.
- The `sx` prop is allowed only for genuinely one-off, non-conditional layout nudges (a single `sx={{ mt: 1 }}`). The moment a style is conditional or reused in a second place, it moves into `.styles.ts` as a `styled()` component — a repeated `sx` object across files is a review finding, not a stylistic nit.
- No hardcoded hex colors, raw `px` spacing, or raw font sizes in `.styles.ts` — always `theme.palette.*`, `theme.spacing()`, `theme.typography.*`, sourced from the Marine Design System token mapping (FDD §9.3). A hardcoded `#2563EB` in a `.styles.ts` file is what a lint rule (`no-restricted-syntax` on hex-literal `JSXAttribute`/template-literal patterns, wired in `packages/config`) should catch before review does.
- Every pure component is wrapped in `React.memo` by default (see `StaffCard` above) — default shallow-compare is fine for the common case (primitive + DTO props); a custom comparator is only written, and commented with *why*, when a prop is an array/object that's semantically equal across renders but not reference-equal.

## 7. Performance Strategy

Principles, in the "agnostic to dataset size" sense defined in §1:

### 7.1 Prop-stability is the View's job, not the component's

Pure components assume `React.memo`'s shallow compare works, which means Views — not pure components — own memoizing callbacks/derived arrays before passing them down:

```typescript
// StaffManagementView.tsx
const handleEditRow = useCallback((id: string) => { setEditingStaffId(id); editDialog.open(); }, [editDialog]);
const sortedStaff = useMemo(() => sortStaff(staffList, sortState), [staffList, sortState]);
```
A pure component never needs to `useMemo` internally to protect itself from a caller's inline literal — that responsibility sits one layer up, consistently, so a code reviewer knows exactly where to look when a list re-renders too often.

### 7.2 Virtualization is a drop-in, not a rewrite

`DataTable<T>` accepts an optional `virtualize?: boolean` prop (backed by `@tanstack/react-virtual` internally). Small lists (most restaurants' staff rosters) render with `virtualize` unset — plain DOM rows, simplest possible render path. Large lists (platform-wide audit log, a company with hundreds of staff across restaurants) pass `virtualize={true}`. The rows/columns/sort/pagination contract is identical either way — a caller flips one prop when data volume crosses a threshold, rather than swapping components.

*Revision note (2026-09-24):* every `DataTable` call site now carries an omni-search `filters` def (one `kind: 'search'` filter ORing a `matches` predicate across that table's human-readable text fields), driven by `useTableFilters` for the in-memory tables and by `DataTableFilterBar` standalone for `AuditLogViewerView`'s server-side params. Filter defs live as a module const beside `columns` in the same file — a `matches` predicate is domain knowledge about the row type, and a stable const reference is also what `useTableFilters`' `filters` dependency requires (§7.1). Two exceptions: `TeamManagementView`/`TimeLogsEditorView` build their filter def in a `useMemo` instead of a module const, because their `matches` predicate closes over View-local state (`staffNameById`) rather than reading the row directly — still a stable reference per render, just not static. The two server-paginated tables (`InvoiceHistoryTable`, `AuditLogViewerView`) only ever search the rows/page already loaded, not the full dataset — their search filter is labelled accordingly ("Search this page" / "Search loaded entries") rather than gaining a new API query param. This also surfaced a `DataTable` empty-state bug: the never-had-data vs. filtered-to-zero branching used to key off whether filter *defs* were configured (`hasFilters`), which broke once defs are attached unconditionally — a genuinely empty table would show "no results match the current filters" instead of its real empty message. Fixed by keying the branch off whether a filter is actually *active* (`hasActiveFilters`: some `filterValues` entry is non-empty) instead.

### 7.3 Route-based code splitting

Every Page is a `React.lazy` route chunk with a `Suspense` boundary at the router level (not per-Page) — this is what keeps `web-kiosk`'s bundle from ever pulling in admin code, mechanically, not just by convention (FDD §9.1's "kiosk should never ship admin code" is enforced by which Pages exist in that app's router at all, and code-splitting means even a shared package's admin-only export can't bloat the kiosk bundle if the kiosk router never imports the Page that imports it).

### 7.4 Realtime event coalescing

A busy kiosk can emit many `timelog.updated` events in a short window (multiple staff clocking in at shift-change). Raw contexts debounce same-type WS events via `useDebouncedValue` (§4.1, ~250ms) before triggering a refetch — this bounds re-render frequency independent of how bursty the underlying event stream is, which is the same "agnostic to scale" principle applied to time instead of row count.

### 7.5 Context value stability

Each `constate` raw context memoizes its exposed value object; a context is split into multiple `createContainer` calls rather than one large object when its consumers only need disjoint subsets (e.g. `StaffContext`'s list vs. its loading flag are already separate fields above specifically so a component reading only `isLoading` doesn't re-render on every list mutation).

## 8. Testing Strategy (elaborates FDD §11 for the frontend layer)

| Layer | Test approach |
|---|---|
| Pure components (`packages/ui`, app `components/`) | RTL render + interaction tests, `.test.tsx`; Storybook stories double as visual-regression baseline |
| Pure hooks (`packages/ui/hooks`) | `renderHook` from `@testing-library/react`, table-driven for logic-heavy ones (`usePagination`, `useSortableColumns`) |
| Domain-owning hooks / composed hooks | Mock `packages/api-client` + WS client; assert state transitions and that the right WS event triggers the right refetch (§4.2's table is the assertion surface) |
| Views | RTL with a constate test-provider wrapping mocked contexts — this is where most business-logic-adjacent frontend tests concentrate, deliberately, since Views are where hook + component behavior actually combines |
| Pages | Minimal: route-guard redirect behavior and Suspense/error-boundary fallback rendering only — deep logic is already covered at the View/hook layer, so a Page test asserting business logic is a signal that logic leaked into the wrong layer |

## 9. Form Validation: `zod`, Not `class-validator`

As discussed against the backend TDD: `class-validator`/`class-transformer` are decorator + `reflect-metadata` based and scoped to `apps/api` DTOs (backend TDD §13) — not brought into the frontend. Forms use **zod** schemas via `useFormValidationState` (§4.1), which wraps `react-hook-form`'s `zodResolver`. `packages/types`' response/request DTO *shapes* (interfaces, not the decorated classes) are still the source of truth for what fields exist and their types — a zod schema for, say, `PayrollPolicyForm` is written against `CreatePayrollAdjustmentPolicyDto`'s TypeScript shape, so a field rename in `packages/types` is at minimum a type error in the zod schema, even though the validation *rules* themselves (min/max, required-ness) are maintained separately and don't auto-sync — flagged as a known duplication in §10.

## 10. Open Frontend Technical Questions

- **zod/class-validator duplication (§9):** validation *rules* (not just shapes) can drift between a backend DTO's `class-validator` decorators and a frontend form's `zod` schema — e.g. backend tightens `roundingIncrementMinutes` to a max of 60 and the frontend form still allows 120, so a submit round-trips to a 400 instead of failing inline. No shared source of truth exists yet; revisit if this causes real bugs, rather than building codegen for it speculatively now.
- **Virtualization library choice** (`@tanstack/react-virtual` assumed in §7.2): not benchmarked against `react-window` for this app's actual row-renderer complexity (`TimeLogRow`'s tooltip in particular). Prototype against a realistic `DataTable` during the Phase 6 reporting/dashboard work, where row counts first get large.

  *Revision note (2026-09-24):* Resolved — `@tanstack/react-virtual` is the chosen library, backing `DataTable`'s `virtualize?: boolean` prop for real (`packages/ui/src/components/DataTable/DataTable.tsx`), wired up first for `TimeLogsEditorView`'s `TimeLogRow` rows. It uses **measured, dynamic row heights** via the virtualizer's `measureElement` (a ref callback on each rendered row), not a fixed row-height assumption — `estimateSize` only supplies the initial guess before a row's first measurement settles. This was specifically to support `TimeLogRow`'s tooltip-triggering content rendering and measuring correctly; the direct `measureElement` + tooltip approach worked without needing a `react-window` fallback.
- **Scaffolding tool** (`plop` assumed in §5.1): reasonable default, not load-bearing — decide alongside the Phase 0 monorepo scaffold, same timing as the backend TDD's own Phase 0 open items.
- ~~**Sentry vs. logging-proxy for frontend errors:**~~ **Decided, 2026-09-24.** *Revision note (2026-09-24):* Built a custom POST-based reporter through the backend's first-party `POST /client-errors` endpoint (backend TDD §14) — not a third-party SDK like Sentry. Concretely: `packages/ui` exports a class-component `AppErrorBoundary` (React error boundaries require classes; mounted once per app at the router root per §5's "Page owns the top-level Suspense/error boundary" rule) and an `installGlobalErrorReporting()` utility called from each app's `main.tsx` to catch `window.onerror`/`unhandledrejection` — the async/event-handler errors a React error boundary's `componentDidCatch` contract never sees. Both build an identical report payload (`message`, `stack`, `url`, `userAgent`, `appName`, `releaseHash`, optional `userId`/`companyId`) and hand it to an `onReport` callback prop rather than importing `@shift-tracker/api-client` directly — `packages/ui` has no established pattern for depending on `packages/api-client` or `packages/types` (grepped: zero existing components do), so each app supplies `onReport` from its own `services/observabilityService.ts` (the layer §2 already reserves for all `api-client` calls), keeping `packages/ui` dependency-free rather than adding a new cross-package edge for this one feature. **Why not Sentry:** matches this repo's existing pattern of routing every backend call through `packages/api-client` for consistent tenant scoping/RBAC (even though `POST /client-errors` itself is intentionally unauthenticated, per backend TDD §14, since errors can happen pre-login) and avoids a new vendor dependency/cost surface before there's a concrete need for one of Sentry's differentiators (source maps, release health, etc.) — revisit if `packages/ui`'s custom reporter proves insufficient.

  *Revision note (2026-09-24):* **Decided — logging-proxy, not a third-party SDK.** Frontend errors are reported through a first-party backend endpoint (`POST /client-errors`, `apps/api/src/observability`, documented in `TECHNICAL_DESIGN.md` §5/§12/§14) that logs into the existing structured-log pipeline (`packages/logging`, nestjs-pino → CloudWatch per `INFRASTRUCTURE_FDD.md`), rather than a third-party SDK such as Sentry. This keeps error data in-house with no new vendor dependency, and is consistent with the rest of this design's "no new infrastructure beyond what `INFRASTRUCTURE_FDD.md` already provisions" principle (TDD §14.1). An `ErrorBoundary` at the Views/Pages layer reports through this endpoint (unauthenticated, since a crash can happen pre-login) rather than through any third-party error channel.
- ~~**409 clock-in race — resync vs. guess:**~~ **Decided (product-owner, 2026-09-08).** `useTimeTracking`'s `clock-in` handler previously responded to a 409 `ALREADY_CLOCKED_IN` (two devices racing to clock the same staff member in) by locally asserting `status = 'CLOCKED_IN'` — a guess that's wrong whenever the real state is actually `ON_BREAK` (another device started a break in the interim), which would make `ClockActionButton` offer the wrong next action. Backend TDD §9's revision note adds `GET /staff/:id/current-status` (device-token-gated, same guard as the punch endpoints) for exactly this. **Contract:** on a `clock-in` 409, `useTimeTracking` must call `GET /staff/:id/current-status` and set `status` from its verified response — never from an assumption about what the 409 implies. If the resync call itself fails (network error distinct from the punch race), fall back to an explicit non-dismissing error state ("Status unknown — ask your manager to confirm") rather than asserting any status; this fallback path is for "the server is unreachable," not the normal 409 case, and it must never silently default to `CLOCKED_IN` or any other guessed value. Same rule applies symmetrically to `break-start`/`break-end` 409s if/when those return an analogous conflict — resync via the same endpoint, don't infer.

## 11. Reporting & CSV Export (implements FDD Phase 6; backend TDD §18)

*Added in review — Phase 6 had no frontend design at all, unlike every other phase.*

**Components (`web-admin`-specific, §3.2):** `PayrollReportTable` (pure, `packages/ui` `DataTable` configured with per-staff columns), `DashboardStatsGrid` (pure, composes the shared `StatTile` already anticipated in §3.1 for this phase), `ReportDateRangePicker` (pure, built from the `FormField` family).

**View/Page:** `PayrollReportView` calls `useReporting(restaurantId)`, holds the selected date range as local state (not domain state — it's this View's own UI concern per §5's layering rule), and renders `ReportDateRangePicker` + `PayrollReportTable` + an export button. `PayrollReportPage` — route `/restaurants/:restaurantId/reports/payroll` — applies the same `useRequireRole(['OWNER', 'MANAGER'], restaurantId)` guard as every other admin page.

**CSV download mechanics — the one genuinely new client-side pattern here:** the admin app's access token is a bearer JWT held in memory/short-lived storage, not a cookie (backend TDD §6), so a plain `<a href="/reports/payroll/export.csv">` cannot carry auth. `useReporting`'s `exportCsv()` instead does an authenticated `fetch` via `packages/api-client` (same client every other call uses, so tenant scoping and RBAC are enforced identically to any other request — this isn't a bypass path), receives the response as a `Blob`, and triggers the save via a temporary `URL.createObjectURL` + synthetic `<a download>` click, revoking the object URL immediately after. This keeps `packages/api-client` as the only layer that ever touches `apps/api` (§2's rule), even for a file download.

**Testing:** `PayrollReportView.test.tsx` mocks `useReporting` and asserts the date-range change triggers a refetch with the new range; `exportCsv` is tested at the hook level (mocked `api-client` response → blob → object-URL creation), not via an RTL DOM assertion on the synthetic anchor, since jsdom doesn't perform real downloads.

## 12. Team & Access Management (implements backend TDD §6.4–§6.5)

*Added in review — the invite flow (backend TDD §6.4) and its revoke counterpart (§6.5) had a backend API but no frontend design anywhere, the same class of gap §11 already fixed for reporting.*

**Components (`web-admin`-specific, §3.2):** `TeamMemberRow` (above) and an `InviteFormDialog` (pure, `FormField` family — email + role select + a conditional restaurant picker shown only when role is Manager, matching backend TDD §6.4's `restaurantId` being "required and only meaningful when `role='MANAGER'`").

**View/Page:** `TeamManagementView` calls `useTeamManagement(companyId)`, renders a `DataTable` of `TeamMemberRow`s plus an "Invite" button opening `InviteFormDialog`; a revoke click opens the shared `ConfirmDialog` (§3.1) before calling through — the same "destructive action needs confirmation" contract already used for device revocation. `TeamManagementPage` — route `/companies/:companyId/team` — guards with `useRequireRole(['OWNER'])` for the invite/revoke actions; a `MANAGER` visiting the page (if linked to it at all) would see it read-only, since only an `OWNER` can grant or revoke access per backend TDD §6.4/§6.5.

**Testing:** `TeamManagementView.test.tsx` mocks `useTeamManagement` and asserts a revoke action is gated behind `ConfirmDialog` confirmation before the callback fires, and that submitting `InviteFormDialog` with `role='MANAGER'` and no restaurant selected fails client-side validation before any network call — mirroring the required-when pattern already validated server-side.
