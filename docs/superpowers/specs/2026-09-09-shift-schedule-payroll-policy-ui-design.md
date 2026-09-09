# Shift/Schedule Management + Payroll Policy Config UI (`web-admin`) — Design

Status: Draft v1
Source docs: [`FRONTEND_TECHNICAL_DESIGN.md`](../../TDD/FRONTEND_TECHNICAL_DESIGN.md) §3.2 (pure component taxonomy), §4.2 (domain-owning hooks table), §5 (View/Page composition pattern); [`TECHNICAL_DESIGN.md`](../../TDD/TECHNICAL_DESIGN.md) §8 (Payroll Adjustment Engine), §11 (AI Schedule Generation Pipeline); [`packages-ui-component-library-design.md`](./2026-09-07-packages-ui-component-library-design.md) (shared component/hook names and build order — this design follows those names rather than reintroducing new ones).

## 1. Purpose & Scope

Two backend feature areas — Shift/Schedule management (manual CRUD + AI-generate/review/publish, backend TDD §11) and Payroll Policy configuration (company/restaurant scope, backend TDD §8) — are fully built on the API side (`ShiftsController`, `SchedulesAiController`, `CompanyPayrollPolicyController`, `RestaurantPayrollPolicyController`, all DTOs in `packages/types`) but have **zero `web-admin` UI**. This document designs that UI, following the pure-component/View/Page layering and `constate` hook taxonomy already fixed in the frontend TDD.

**In scope:** manual shift CRUD, AI-generate + draft review + publish flow, and payroll policy read/write at both company and restaurant scope.

**Explicitly out of scope for this pass:** Reporting/CSV export (frontend TDD §11 — separate, already-speced follow-up), Team Management (already built).

## 2. Shared `packages/ui` Prerequisites

The 2026-09-07 component library design already named and sequenced every shared primitive this feature needs — nothing here introduces a new name. As of this design, only that doc's "Foundation atoms" and part of "Form atoms" groups are built. This feature requires pulling forward the following from groups 3–5 of that doc's §9 build order, scoped to only what these two features actually consume (not the full ~55-component catalog):

| Component/hook | From group | Used for |
|---|---|---|
| `Dropdown` / `DropdownWithLabel` | 3 (Form molecules) | Staff picker (AI-generate dialog), rounding-direction select (Payroll Policy form) |
| `DatePickerInput` | 3 (Form molecules) | AI-generate week-start date |
| `TimePicker` | 3 (Form molecules) | Manual shift start/end time entry |
| `ToggleButtonGroup` | 5 (Navigation & selection molecules) | Payroll Policy's company/restaurant scope toggle |
| `Toast` / `ToastHost` + `useToast` | 4 (Feedback & structure) | AI job-completed notification, save confirmations, error surfacing |
| `EmptyState` | 4 (Feedback & structure) | "No shifts this week" / "No draft batch to review" |
| `useDebouncedValue` | already planned (§7 of that doc) | Coalescing `shift.published`/`schedule.ai_job.completed` WS events before `ShiftContext` refetches (frontend TDD §7.4) |

These seven items become **Phase 1** of the implementation plan — small, reusable, and unblock both features. No other component from the 2026-09-07 catalog (e.g. `Card`, `Modal` family, `Filters`, `Menu`) is required here; `ShiftFormDialog`/`AiGenerateDialog` use the existing `ConfirmDialog`-adjacent dialog pattern already proven by `StaffFormDialog`, not the not-yet-built `Modal` base.

## 3. Shift/Schedule Management

### 3.1 Pure components (`web-admin`-specific, per frontend TDD §3.2)

| Component | Purpose |
|---|---|
| `ShiftBlock` | Renders one shift (staff name, time range); color driven by a `source: 'MANUAL' \| 'AI_GENERATED'` prop, not internal logic |
| `ShiftSourceBadge` | Wraps shared `Chip`/`StatusBadge`; purely presentational label for `source` |
| `WeeklyCalendarGrid` | Staff-rows × day-columns grid; takes `shifts: ShiftResponseDto[]` + `onSlotClick`/`onShiftClick` callbacks. Knows nothing about fetching, drafts, or publish state — that's the View's job to filter before passing rows in |
| `ShiftFormDialog` | Create/edit a single manual shift — staff `Dropdown`, `TimePicker` × 2, submit/cancel |
| `AiGenerateDialog` | Staff-multiselect `Dropdown`, `DatePickerInput` (week start), optional target-hours inputs per staff |
| `AiDraftReviewBanner` | Shown when an active draft batch exists: shift count, "Publish" / "Discard" actions — pure, driven by `draftShiftCount` and callback props |

### 3.2 Context & hook

- **`ShiftContext`** (raw constate, per frontend TDD §4.2's fixed table): `{ shifts, setShifts, isLoading, setIsLoading }`. Subscribes to `shift.published` and `schedule.ai_job.completed`, both debounced via `useDebouncedValue` (~250ms, per §7.4) before triggering a refetch.
- **`useShiftManagement(restaurantId)`** (composed hook): fetch-on-mount (`GET /restaurants/:id/shifts`), manual `createShift`/`updateShift`/`deleteShift`, `generateAiDraft(request)` (calls `POST .../ai-generate`, stores the returned `jobId` as local state — this is the *only* handle the client has on an in-flight batch, since generation is async and there is no job-status-polling endpoint), `publishAiDraft()` (calls `POST .../ai-generate/:jobId/publish` with the stored `jobId`).
  - **Draft derivation:** there is no "get draft batch" endpoint. Draft shifts are derived client-side: `shifts.filter(s => s.draftBatchId === activeJobId && !s.publishedAt)`. `activeJobId` is cleared on publish or on navigating away (it is not persisted — refreshing the page while a generation is in flight means the manager re-discovers the draft only once `schedule.ai_job.completed` fires and refetches; there is no batch-listing endpoint to recover an in-flight `jobId` after a hard refresh, which is an accepted limitation, not a bug to work around here).
  - On the `schedule.ai_job.completed` WS event (`{ restaurantId, jobId, shiftCount }`), the hook sets `activeJobId = jobId` (in case the generate response was missed or this is a different tab) and calls `useToast().show(...)` so the manager is notified even if they've navigated elsewhere in the app.

### 3.3 View & Page

- **`ScheduleManagementView`** — composes `useShiftManagement(restaurantId)` **and** `useStaffManagement(restaurantId)` (two domains; explicitly permitted by frontend TDD §5's "occasionally two, if a view genuinely spans two domains, e.g. a schedule view" example — this is that exact case, needed to resolve `staffId` → name for `WeeklyCalendarGrid` and `ShiftFormDialog`). Owns local UI state: selected week (via a week-navigation control, not `DatePickerInput` — just prev/next arrows), which dialog is open (`useDisclosure`), which shift is being edited.
- **`ScheduleManagementPage`** — route `/restaurants/:restaurantId/schedule`, `useRequireRole(['OWNER', 'MANAGER'], restaurantId)` guard (route-guard only, no business logic, per §5).

## 4. Payroll Policy Configuration

### 4.1 Pure component

- **`PayrollPolicyForm`** — `Dropdown` (rounding direction), text/number `FormField`s (rounding increment, grace period, auto-deduct minutes, auto-deduct threshold — nullable). Validated via a `zod` schema written against `UpsertPayrollPolicyRequestDto`'s shape (frontend TDD §9). Pure: takes `initialValues`, `isSubmitting`, `onSubmit` as props. *Revision note (post-implementation):* the `ToggleButtonGroup` scope toggle and its `scope`/`onScopeChange` props were moved up into `PayrollPolicySettingsView` rather than kept here — this component only ever edits the fields of one already-selected scope, since the View already owns the scope selection as local UI state and there was no benefit to threading it through this component too.

### 4.2 Hook (no raw context)

- **`usePayrollPolicy(scope, companyId, restaurantId)`** — this is a single-record, low-churn resource (mirrors `RestaurantContext`'s documented exception in frontend TDD §4.2 table: "none [WS subscription]; low-churn, reads `useAuthContext()` directly"). No `constate` container is introduced. The hook decides which controller to call based on the explicit `scope` param: `GET/PUT /companies/:id/payroll-policy` when scope is `'COMPANY'`, `GET/PUT /restaurants/:id/payroll-policy` when scope is `'RESTAURANT'`. Refetches on scope or `restaurantId` change, not on any WS event — policy changes are always the result of this exact form's own submit, there's no other writer to react to. *Revision note (post-implementation):* signature takes `scope` explicitly rather than inferring it from whether `restaurantId` is present — this makes the "Restaurant scope selected but no restaurant chosen yet" state unambiguous, and is guarded explicitly in both `refetch`/`save` rather than being inferred from a possibly-stale `restaurantId` value.

### 4.3 View & Page

- **`PayrollPolicySettingsView`** — holds the scope toggle (`'COMPANY' | 'RESTAURANT'`, rendered here via `ToggleButtonGroup`) and, when Restaurant is selected, the chosen restaurant id, as local UI state (per §5: this is the View's own concern, not domain state). Calls `usePayrollPolicy(scope, companyId, selectedRestaurantId)`, renders a restaurant `Dropdown` (only visible in Restaurant scope, sourced from `useRestaurantManagement()`'s already-fetched list — third composed-hook call, but read-only/no-mutation use, consistent with the "two domains" allowance in §5 since this is genuinely reading restaurant identity, not a third piece of business logic) plus `PayrollPolicyForm`.
- **`PayrollPolicySettingsPage`** — route `/companies/:companyId/payroll-policy`, `useRequireRole(['OWNER'])` guard — policy changes affect pay calculation company-wide, so unlike Shift management this is Owner-only, matching backend TDD §8's write-access rule for both policy controllers.

## 5. Navigation

Both pages get entries in `AdminShellView`'s existing nav (the `AppHeader`/nav-rail component already in place): "Schedule" appears per-restaurant (alongside Staff/Devices), "Payroll Policy" appears under company-level settings (alongside Team).

## 6. Testing (per frontend TDD §8)

- Pure components: RTL render/interaction tests + Storybook stories (`ShiftBlock`, `WeeklyCalendarGrid`, `ShiftFormDialog`, `AiGenerateDialog`, `AiDraftReviewBanner`, `PayrollPolicyForm`).
- `useShiftManagement`/`usePayrollPolicy`: mock `packages/api-client` + WS client; assert `schedule.ai_job.completed` triggers both a refetch and a toast; assert `usePayrollPolicy` calls the company vs. restaurant endpoint correctly based on scope.
- Views: RTL with a constate test-provider wrapping mocked `ShiftContext`/`StaffContext`; assert draft-batch derivation logic (`draftBatchId` + `publishedAt` filtering) directly, since that's real business logic living in the hook.
- Pages: route-guard smoke tests only (`OWNER`/`MANAGER` for Schedule, `OWNER`-only for Payroll Policy).

## 7. Open items carried forward (not blocking this design)

- **Recovering an in-flight AI job after a hard refresh** (§3.2) — accepted as a known limitation; revisit only if it becomes a real reported pain point (mirrors the FDD's stated pattern for deferring speculative scope).
- **Virtualization for `WeeklyCalendarGrid`** — not needed at typical restaurant staff-roster sizes; the existing `DataTable` virtualization open question (frontend TDD §10) is unrelated to this grid, which is not a `DataTable`.
