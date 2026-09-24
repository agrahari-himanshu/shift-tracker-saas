# Shift Tracker SaaS — Comprehensive Task Roadmap

Last updated: 2026-09-15  
Status: Phases 1–7 Complete ✅ (backend + frontend implementation for Restaurants/Staff, Devices, Shifts/AI Scheduling, TimeLogs/Payroll, Reporting, Platform Admin, and web-kiosk all exist, work, and are now covered by automated tests for the previously-named gaps) | Billing Phases B0–B4 Complete ✅ (`Plan`/`Subscription`/`Invoice`/`PaymentMethod`/`BillingEvent` schema incl. hand-edited partial unique index + RLS policies, `PaymentProviderAdapter` interface now in `@shift-tracker/payment-providers` with both `StripeAdapter` and `RazorpayAdapter`, `PaymentProviderFactory` per-company provider selection, `BillingService`, `BillingPlanContextResolver` now wired into `AppModule`/`FeatureFlagsModule`'s `PLAN_CONTEXT_RESOLVER` via `PlanContextResolverModule`, webhook endpoints + `ProcessBillingEventJob`/trial-expiry-dunning repeatable job, web-admin billing settings UI with dunning banners + trial countdown — see Billing Phases section below for verification detail) | AWS Infrastructure Setup Planned (explicitly out of scope for this effort)

---

## Executive Summary

**Phase 1 Status:** ✅ Complete (59/62 tests passing; substantial additional e2e/unit coverage landed since — see Group 6 items below)
- Auth (signup/login/refresh-rotation/verify-email/forgot-reset/resend-verification)
- Company/CompanyMembership management (CRUD, OWNER-only invites, revoke)
- Platform Admin (cross-tenant company list, suspend/reinstate)
- Feature Flags (override → plan → default resolution, Redis cache)
- Notifications (SES-backed email with console adapter)
- RLS policies (defense-in-depth tenant isolation)
- Frontend: web-admin, web-platform, packages/ui (TextField, DataTable, ConfirmDialog, StatusBadge, hooks)

---

## Phase 1 Closeout (Pre-Phase 2)

### Critical Path

- [x] **Implement non-superuser Postgres app role (BLOCKING Phase 2)** — done: `docker/init-app-role.sh` creates the `shift_tracker_app` role (`LOGIN`, `NOINHERIT`, no `BYPASSRLS`) with explicit table/sequence grants, wired into `docker-compose.yml`'s Postgres init scripts; `apps/api/test/tenant-isolation.e2e-spec.ts` ("Verify app database role is non-superuser (TDD §4.2)") asserts `current_user = 'shift_tracker_app'` and `usebypassrls = false` (2026-09-09 verification)
  - Create non-superuser app role with explicit `SELECT/INSERT/UPDATE/DELETE` permissions
  - Update `docker-compose.yml` to use new role
  - Secure role password via `.env.local` (dev) or AWS Secrets Manager (production)
  - Add assertion to `tenant-isolation.e2e-spec.ts`: verify connected role has `rolbypassrls = false`
  - Status: Assigned to Phase 1 closeout (2026-09-07 decision)
  - Impact: Completes defense-in-depth RLS layer for tenant isolation

---

## Phase 2: Restaurant + Staff Management

### Scope
- Restaurant CRUD (create, read, update, delete)
- Staff management (create, read, update, delete, PIN-based)
- RestaurantManager assignment (many-to-many)
- Weekly hour cap display/configuration

### Tasks

- [x] **Backend Implementation**
  - [x] Implement `RestaurantService` + controllers (`GET/POST /restaurants`, `GET/PATCH/DELETE /restaurants/:id`) — `apps/api/src/restaurants/restaurants.service.ts` + `restaurants.controller.ts` (2026-09-09 verification)
  - [x] Implement `StaffService` + controllers (`GET/POST /staff`, `GET/PATCH/DELETE /staff/:id`) — `apps/api/src/staff/staff.service.ts` + `staff.controller.ts` (2026-09-09 verification)
  - [x] Implement `RestaurantManagerService` (manager assignment/revocation) — `apps/api/src/restaurants/restaurant-manager.service.ts`; assignment happens via the `POST /companies/:id/invites` (role `MANAGER`, `restaurantId`) + accept flow rather than a dedicated endpoint, revocation via `DELETE /restaurants/:restaurantId/managers/:userId` — both covered by `restaurant-manager-assignment.e2e-spec.ts` (2026-09-09 verification)
  - [x] Add `Staff.weeklyHourCap` validation and display logic — `@IsNumber()/@Min(0)` on `CreateStaffRequestDto.weeklyHourCap` (`packages/types/src/staff/create-staff-request.dto.ts`), displayed in `StaffForm`/`StaffCard`/`StaffTable` (2026-09-09 verification)
  - [x] Update audit logging to capture Restaurant/Staff/RestaurantManager changes — `AuditMetadata.entityType` includes `'Restaurant' | 'Staff' | 'RestaurantManager'`; `restaurants.controller.ts` has `@Audit(...)` on create/update/delete/manager-revoke (2026-09-09 verification)
  - [ ] Wire `@RequiresFeature()` for device-auth-dependent endpoints if applicable — N/A: no Phase 2 Restaurant/Staff endpoint is device-auth-dependent; `DEVICE_AUTH_TOKENS` gating applies only to the Phase 3 `devices` endpoints, already wired there
  - [x] Wire `staff.updated` real-time event emission on Staff create/update/delete (`RealtimeGateway`, TDD §10 — 2026-09-09)

- [x] **Frontend Implementation**
  - [x] Build `StaffCard`, `StaffTable` components (`web-admin`-specific) — `apps/web-admin/src/components/StaffCard`, `components/StaffTable` (2026-09-09 verification)
  - [x] Build `StaffManagementView` (pure components + `useStaffManagement` hook) — `apps/web-admin/src/views/StaffManagementView` (2026-09-09 verification)
  - [x] Build `StaffManagementPage` (route: `/restaurants/:restaurantId/staff`) — `apps/web-admin/src/pages/StaffManagementPage`, routed in `App.tsx` (2026-09-09 verification)
  - [x] Implement `useStaffManagement` composed hook (fetch, WS subscription to `staff.updated`, optimistic updates) — `useDebouncedValue` now exists (`packages/ui/src/hooks/useDebouncedValue`), unblocking `apps/web-admin/src/hooks/useStaffManagement.ts`: it subscribes to `staff.updated`, debounces refetch triggers ~250ms via `useDebouncedValue`, and `createStaff`/`updateStaff`/`deleteStaff` now apply an optimistic update to local state (2026-09-15 verification)
  - [x] Add staff list to `web-admin` app shell navigation — reachable via the "Staff" row action on `RestaurantTable` → `/restaurants/:restaurantId/staff` (not a top-level nav item, since Staff is restaurant-scoped) (2026-09-09 verification)
  - [x] Display `weeklyHourCap` field in staff form — `apps/web-admin/src/components/StaffForm` (2026-09-09 verification)

- [x] **Testing**
  - [x] Restaurant CRUD e2e tests — `apps/api/test/restaurant-crud.e2e-spec.ts` (2026-09-09 verification)
  - [x] Staff CRUD e2e tests with PIN hashing verification — `apps/api/test/staff-crud.e2e-spec.ts` (bcrypt hash differs from plaintext, re-hash on update, never exposes `pinHash`) (2026-09-09 verification)
  - [x] RestaurantManager assignment e2e tests — `apps/api/test/restaurant-manager-assignment.e2e-spec.ts` (2026-09-09 verification)
  - [x] Staff list real-time updates via WebSocket (`staff.updated` event) — `RealtimeGateway` built and manually verified (JWT-authenticated connect + broadcast) 2026-09-09; now also covered by an automated spec: `apps/api/test/staff-list-websocket.e2e-spec.ts` (room scoping, multi-subscriber, payload shape)
  - [x] Cross-restaurant staff isolation (tenant scoping) — `apps/api/test/cross-restaurant-isolation.e2e-spec.ts` (2026-09-09 verification)

### Known Gap (found during 2026-09-09 TODO verification pass) — CLOSED 2026-09-15

- [x] **`GET /restaurants` has no `MANAGER`-scoping filter** — fixed: `RestaurantsController.listRestaurants()` (`apps/api/src/restaurants/restaurants.controller.ts`) now calls `AuthorizationService.getAccessibleRestaurantIds(user, companyId)` and passes the resulting ids into `RestaurantsService.list(restaurantIds)`, matching the existing `OWNER`/`PLATFORM_ADMIN` (`null` = company-wide) vs. `MANAGER` (own `RestaurantManager` ids) scoping shape already used by `GET /companies/:id/audit-log` and `GET /companies/:id/reports/dashboard` (2026-09-15 verification)

---

## Phase 3: Device Enrollment & Server-Issued Tokens

### Scope
- Device enrollment codes (10-min, single-use)
- Device JWT minting (server-issued, revocable)
- Device trust model (signature + DB lookup verification)
- Kiosk device management UI

### Tasks

- [x] **Backend Implementation**
  - [x] Implement `DeviceService` (enrollment-code generation, device creation, token minting) — `apps/api/src/devices/devices.service.ts` (2026-09-09 verification)
  - [x] Implement `POST /devices/enrollment-codes` (10-min single-use code generation) — `devices.controller.ts` (2026-09-09 verification)
  - [x] Implement `POST /devices/redeem` (unauthenticated; creates Device + mints JWT) — `devices.controller.ts` (2026-09-09 verification)
  - [x] Implement `POST /devices/:id/revoke` (sets `revokedAt`) — `devices.controller.ts` (2026-09-09 verification)
  - [x] Implement device-token verification guard for kiosk punch endpoints — `DeviceAuthGuard` (`apps/api/src/devices/guards/device-auth.guard.ts`), used on all `timelogs.controller.ts` punch routes (2026-09-09 verification)
  - [x] Implement `@RequiresFeature('DEVICE_AUTH_TOKENS')` gate — `devices.controller.ts` line ~91 (2026-09-09 verification)
  - [x] Update audit logging for device creation/revocation — `@Audit({ action: 'device.created', ... })` / `@Audit({ action: 'device.revoked', ... })` in `devices.controller.ts` (2026-09-09 verification)
  - [x] Wire `device.revoked` real-time event emission on `POST /devices/:id/revoke` (`RealtimeGateway`, TDD §10 — 2026-09-09)

- [x] **Frontend Implementation (`web-admin`)**
  - [x] Build `EnrollmentCodeDisplay` component (large-digit code + live countdown) — `apps/web-admin/src/components/EnrollmentCodeDisplay` (2026-09-09 verification)
  - [x] Build `DeviceCard` component (enrollment/last-seen/revoke action) — `apps/web-admin/src/components/DeviceCard` (2026-09-09 verification)
  - [x] Build `DeviceManagementView` (pure components + `useDeviceManagement` hook) — `apps/web-admin/src/views/DeviceManagementView` (2026-09-09 verification)
  - [x] Implement `useDeviceManagement` hook (enrollment, redemption polling, revoke) — `apps/web-admin/src/hooks/useDeviceManagement.ts` (2026-09-09 verification)
  - [x] Add device manager to admin app — `DeviceManagementPage`/`/restaurants/:restaurantId/devices` route exist (`App.tsx`) and are now reachable via a "Devices" row action on `RestaurantTable` (`apps/web-admin/src/components/RestaurantTable/RestaurantTable.tsx`'s `onDevices` prop + button) (2026-09-15 verification)

- [x] **Frontend Implementation (`web-kiosk`)**
  - [x] Add device enrollment/redemption flow to kiosk startup — `apps/web-kiosk/src/views/EnrollmentView`, `components/EnrollmentCodeForm` (2026-09-09 verification)

- [x] **Testing**
  - [x] `device-trust.e2e-spec.ts`: concurrent redemption resolves exactly one 201 and one 409 — see `'resolves exactly one 201 and one 409 for two concurrent redemptions of the same code'` (2026-09-09 verification)
  - [x] Revoked device token rejection on next punch — see `'rejects a revoked device token on the very next request (no propagation delay)'` (2026-09-09 verification)
  - [x] Device token signature verification — see `'rejects an invalid/garbage device token (401), never trusting signature validity alone'` (2026-09-09 verification)
  - [x] Enrollment code expiry — see `'rejects redemption of an expired code (400)'` (2026-09-09 verification)
  - [x] Feature-flag gate (`DEVICE_AUTH_TOKENS`) — see `'is unreachable (403) for a company without DEVICE_AUTH_TOKENS enabled'` (2026-09-09 verification)

---

## Phase 4: Shift Scheduling & AI Generation

### Scope
- Manual shift creation/editing
- Weekly hour cap constraint display
- AI schedule generation (Gemini API, BullMQ job)
- Draft batch review/publish workflow
- Draft-batch cleanup (7-day soft-delete)

### Tasks

- [x] **Backend Implementation**
  - [x] Implement `ShiftService` + controllers (`GET/POST /shifts`, `GET/PATCH/DELETE /shifts/:id`) — `apps/api/src/shifts/shifts.service.ts` + `shifts.controller.ts` (2026-09-09 verification)
  - [x] Implement `SchedulesAiService` (Gemini integration, BullMQ job enqueueing) — `apps/api/src/schedules-ai/schedules-ai.service.ts` (2026-09-09 verification)
  - [x] Implement `POST /restaurants/:id/schedules/ai-generate` (returns `jobId`) — `schedules-ai.controller.ts` (2026-09-09 verification)
  - [x] Implement `POST /restaurants/:id/schedules/ai-generate/:jobId/publish` (converts draft to published) — `schedules-ai.controller.ts` (2026-09-09 verification)
  - [x] Implement AI job processor (calls Gemini, parses response, creates draft `Shift` rows) — `packages/queue/src/ai-schedule/ai-schedule.processor.ts` (moved out of `apps/api/src/schedules-ai` in a later refactor; 2026-09-17 verification)
  - [x] Implement draft-batch cleanup BullMQ job (soft-delete unpublished AI shifts >7 days old) — dispatched as `AI_DRAFT_CLEANUP_JOB_NAME` on the shared `timelog-housekeeping` queue, run by `packages/queue/src/abandoned-shift/abandoned-shift.processor.ts` (`AI_DRAFT_BATCH_MAX_AGE_MS = 7 days`, `AI_DRAFT_CLEANUP_INTERVAL_MS = 24h`) — see `abandoned-shift.queue.ts`'s doc comment for the 2026-09-08 product-owner decision to keep this off a separate `schedules-ai` queue (moved out of `apps/api/src/timelogs` in a later refactor; 2026-09-17 verification)
  - [x] Implement rate limiting: `throttle:ai-generate:<companyId>` (24h window) — `schedules-ai.controller.ts`/`schedules-ai.module.ts` (2026-09-09 verification)
  - [x] Implement `@RequiresFeature('AI_SCHEDULING')` gate — `schedules-ai.controller.ts` (2026-09-09 verification)
  - [x] Update audit logging for shift creation/updates — `Shift` is in `AuditMetadata.entityType`; `shifts.controller.ts` has `@Audit(...)` (2026-09-09 verification)
  - [x] Wire `shift.published` real-time event emission on manual Shift create/update and AI batch publish (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [x] Wire `schedule.ai_job.completed` real-time event emission on every AI job processor **success** path (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [x] Wire `schedule.ai_job.failed` real-time event emission when BullMQ exhausts all 3 retry attempts on the AI job processor (`packages/queue/src/ai-schedule/ai-schedule.processor.ts` `runGenerate`) — implemented: `REALTIME_EVENTS.SCHEDULE_AI_JOB_FAILED` (`apps/api/src/realtime/realtime.events.ts`) emitted via `@OnEvent` in `apps/api/src/realtime/realtime.gateway.ts` to the restaurant room; covered by `realtime-events.e2e-spec.ts`'s `schedule.ai_job.failed` describe block (2026-09-15 verification)

- [x] **Frontend Implementation (`web-admin`)**
  - [x] Build `ShiftBlock`, `WeeklyCalendarGrid` components — `apps/web-admin/src/components/ShiftBlock`, `components/WeeklyCalendarGrid` (2026-09-09 verification)
  - [x] Build `ShiftManagementView` (pure components + `useShiftManagement` hook) — implemented as `apps/web-admin/src/views/ScheduleManagementView` (same feature, different name) + `hooks/useShiftManagement.ts` (2026-09-09 verification)
  - [x] Implement `useShiftManagement` hook (manual CRUD, AI batch review/publish, WS subscription to `shift.published` + `schedule.ai_job.completed`) — `apps/web-admin/src/hooks/useShiftManagement.ts` (2026-09-09 verification)
  - [x] Add a `schedule.ai_job.failed` WS handler alongside the existing `schedule.ai_job.completed` one in `useShiftManagement` — `apps/web-admin/src/hooks/useShiftManagement.ts`'s `handleJobFailed`, subscribed via `wsClient.on<ScheduleAiJobFailedPayload>('schedule.ai_job.failed', ...)`, clears the "generating…" state and surfaces an error toast (2026-09-15 verification)
  - [x] Add shift manager to admin app — reachable via the "Schedule" row action on `RestaurantTable` → `/restaurants/:restaurantId/schedule` (`ScheduleManagementPage`) (2026-09-09 verification)
  - [x] Display draft batches (with "ready to publish" state) — `apps/web-admin/src/components/AiDraftReviewBanner`, wired into `ScheduleManagementView` (2026-09-09 verification)
  - [x] Show `Staff.weeklyHourCap` as advisory constraint during manual scheduling — `ScheduleManagementView` now passes `staffList` (with `weeklyHourCap`) into `ShiftFormDialog`, which shows an advisory-only notice ("has a N-hour weekly cap. Scheduling beyond it is still allowed...") per TDD §8.5 (2026-09-15 verification)

- [x] **Testing**
  - [x] Manual shift CRUD e2e tests — `apps/api/test/shifts.e2e-spec.ts` (2026-09-09 verification)
  - [x] AI schedule generation e2e tests (mock Gemini response) — `apps/api/test/schedules-ai.e2e-spec.ts` (2026-09-09 verification)
  - [x] Draft batch publish workflow — `schedules-ai.e2e-spec.ts` ("generates a draft batch ... then a manager publishes it") (2026-09-09 verification)
  - [x] Rate-limiting enforcement: `throttle:ai-generate` threshold reached — `apps/api/test/ai-schedule-abuse.e2e-spec.ts` ("rejects a request once the flat 10/24h safety-net limit is exceeded") (2026-09-09 verification)
  - [x] Draft-batch cleanup job (7-day old unpublished shifts soft-deleted, published ones retained) — `ai-schedule-abuse.e2e-spec.ts` ("soft-deletes an unpublished draft batch older than 7 days and leaves a published one untouched") (2026-09-09 verification)
  - [x] Feature-flag gate (`AI_SCHEDULING`) — `ai-schedule-abuse.e2e-spec.ts` / `schedules-ai.e2e-spec.ts` ("403s ai-generate for a company without AI_SCHEDULING enabled") (2026-09-09 verification)
  - [x] WebSocket events: `shift.published`, `schedule.ai_job.completed` — now covered by `apps/api/test/realtime-events.e2e-spec.ts`'s `shift.published` / `schedule.ai_job.completed` describe blocks (2026-09-15 verification)
  - [x] Open question resolution: Gemini-response parsing robustness — `apps/api/src/schedules-ai/gemini-http-schedule.client.spec.ts` covers malformed/non-JSON model output (throws rather than partial guess), a hallucinated `staffId` reference (dropped, not trusted), and non-OK Gemini API status (throws so BullMQ retries) (2026-09-09 verification)

---

## Phase 5: Time Tracking & Payroll Adjustment

### Scope
- Clock-in/out/break-start/break-end (kiosk endpoints)
- Payroll adjustment computation (rounding, grace period, auto-deduct)
- Manual correction (with audit trail)
- Abandoned-shift detection + alert + safety-net auto-close
- Weekly hour cap alert (visibility signal, not a block)
- Real-time gateway (`staff.updated`, `timelog.updated`, `timelog.abandoned_alert`, `timelog.weekly_cap_alert`)

### Tasks

- [x] **Backend Implementation**
  - [x] Implement clock-in/out/break endpoints (device-token authenticated) — `apps/api/src/timelogs/timelogs.controller.ts`, all guarded by `DeviceAuthGuard` (2026-09-09 verification)
  - [x] Implement `TimeLogService.clockOut()` with payroll adjustment computation — `apps/api/src/timelogs/timelogs.service.ts` (2026-09-09 verification)
  - [x] Implement `computePaidMinutes()` algorithm (grace-period bias, rounding, auto-deduct) — `apps/api/src/timelogs/payroll-adjustment.calculator.ts` (2026-09-09 verification)
  - [x] Implement policy resolution (Restaurant → Company → null) — `apps/api/src/timelogs/payroll-policy-resolver.ts` (2026-09-09 verification)
  - [x] Implement `PayrollAdjustmentPolicyService` (company/restaurant-level CRUD) — `apps/api/src/payroll-policies/payroll-policies.service.ts` + `company-payroll-policy.controller.ts` + `restaurant-payroll-policy.controller.ts` (2026-09-09 verification)
  - [x] Implement `PATCH /timelogs/:id/correct` (manual correction with audit capture) — `timelogs.controller.ts`/`timelogs.service.ts` (2026-09-09 verification)
  - [x] **Bug fix (found during Phase 6 Reporting work, decided by product-owner 2026-09-09):** `correct()` never clears `autoClosedAt` when a correction supplies `clockOutAt`. Per TDD §8.4's revision note, `autoClosedAt` is a live "still needs correction" flag, not a permanent historical marker — `correct()` must null it out whenever `dto.clockOutAt !== undefined` (both the reopen-to-`null` branch and the recompute branch), but leave it set if only `breakStartAt`/`breakEndAt` were corrected. Blocks the Phase 6 `pendingCorrectionCount` dashboard counter from ever reaching zero for rows a manager has actually fixed. **Fixed**: `TimeLogsService.correct()` (`apps/api/src/timelogs/timelogs.service.ts` ~line 308-346) now sets `autoClosedAt: null` whenever `dto.clockOutAt !== undefined`, `undefined` (untouched) otherwise; covered by `timelogs.e2e-spec.ts`'s "clears autoClosedAt when a correction supplies a real corrected clockOutAt" / "leaves autoClosedAt set when a correction only touches break times" / "clears autoClosedAt when a correction explicitly reopens the shift" (2026-09-09 verification)
  - [x] Implement abandoned-shift alert scan (5-min BullMQ job; fires once per `TimeLog`) — `packages/queue/src/abandoned-shift/abandoned-shift.processor.ts`/`abandoned-shift.queue.ts` (`ALERT_SCAN_INTERVAL_MS = 5 * 60 * 1000`) (moved out of `apps/api/src/timelogs` in a later refactor; 2026-09-17 verification)
  - [x] Implement abandoned-shift safety-net auto-close (hourly BullMQ job; 16h cap) — same processor (`AUTO_CLOSE_INTERVAL_MS = 60 * 60 * 1000`, `AUTO_CLOSE_HARD_CAP_MINUTES = 16 * 60`) (2026-09-09 verification)
  - [x] Implement weekly-hour-cap alert (at clock-out, if `weeklyHourCap` exceeded) — TDD §8.5, `TimeLogsService.clockOut()` (2026-09-09)
  - [x] Implement `WeeklyHourCapService.getWeekToDatePaidMinutes()` — `apps/api/src/timelogs/weekly-hour-cap.service.ts` (2026-09-09)
  - [x] Update audit logging for `TimeLog` changes + abandoned alerts + auto-closes — `correct()`/clock endpoints audited via `AuditLogInterceptor`; `abandoned-shift.processor.ts` calls `AuditLogService.buildRecordOp(...)`/`.record(...)` directly for the alert-scan and auto-close paths (no HTTP request context available in a BullMQ job) (2026-09-09 verification)
  - [x] Add `TimeLog` to audited-model list — `AuditMetadata.entityType` includes `'TimeLog'`, with `captureBeforeModel: 'timeLog'` support for corrections (2026-09-09 verification)
  - [x] Build the `/realtime` `WebSocketGateway` itself (namespace, room auth, Redis adapter) — was a complete gap (no `@WebSocketGateway` existed anywhere) until 2026-09-09; see `apps/api/src/realtime/`
  - [x] Wire `timelog.updated` real-time event emission on clock-in/out/break-start/break-end (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [x] Wire `timelog.abandoned_alert` real-time event emission on the alert-scan job (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [x] Wire `timelog.weekly_cap_alert` real-time event emission — `WeeklyHourCapService` now exists; emitted from `TimeLogsService.clockOut()` in the same transaction as the payroll-adjustment write (TDD §10/§8.5 — 2026-09-09)

- [x] **Frontend Implementation (`web-admin`)**
  - [x] Build `TimeLogRow` component (displays `paidMinutes`/`breakMinutes` + tooltip over `adjustmentPolicySnapshot`) — `apps/web-admin/src/components/TimeLogRow/TimeLogRow.tsx` (2026-09-15 verification)
  - [x] Build `PayrollPolicyForm` component (scope toggle + rounding/grace/auto-deduct fields) — `apps/web-admin/src/components/PayrollPolicyForm` (2026-09-09 verification)
  - [x] Build `TimeLogsEditorView` (pure components + hooks for viewing/correcting logs) — `apps/web-admin/src/views/TimeLogsEditorView`, composed with `TimeLogRow` + `TimeLogCorrectionDialog` (`apps/web-admin/src/components/TimeLogCorrectionDialog`) and `TimeLogContext` (2026-09-15 verification)
  - [x] Implement `usePayrollPolicy` hook (fetch active policy, write policy) — `apps/web-admin/src/hooks/usePayrollPolicy.ts` (2026-09-09 verification)
  - [x] Implement `useTimeTracking` hook (shares logic with kiosk; supports manual correction flow) — `apps/web-admin/src/hooks/useTimeTracking.ts` exposes `correctTimeLog` (2026-09-09 verification)
  - [x] Add payroll policy settings screen to admin app — `/companies/:companyId/payroll-policy` route + top-nav "Payroll Policy" link (2026-09-09 verification)
  - [x] Add time-log viewer/corrector to admin app — `TimeLogsEditorPage` (`apps/web-admin/src/pages/TimeLogsEditorPage`) now exists, routed alongside the other restaurant-scoped admin pages (2026-09-15 verification)
  - [x] Display real-time alerts: `timelog.abandoned_alert`, `timelog.weekly_cap_alert` — `useTimeTracking` (`apps/web-admin/src/hooks/useTimeTracking.ts`) subscribes to both and exposes `unresolvedAbandonedTimeLogs` + fires a toast on `timelog.weekly_cap_alert` (2026-09-09 verification)
  - [x] Show persistent banner for abandoned shifts (unresolved operational problem) — `AbandonedShiftBanner`, wired into `StaffManagementView` (2026-09-09 verification)
  - [x] Show auto-dismissing toast for weekly cap alerts (informational) — `useTimeTracking`'s `handleWeeklyCapAlert` calls `toast.show(..., 'info')`; `ToastHost` auto-hides non-error toasts after 4s (2026-09-09 verification)

- [x] **Frontend Implementation (`web-kiosk`)**
  - [x] Build `PinPad` component (numeric keypad, emits digits via callback) — `apps/web-kiosk/src/components/PinPad` (2026-09-09 verification)
  - [x] Build `ClockActionButton` component (status-derived label/color) — `apps/web-kiosk/src/components/ClockActionButton` (2026-09-09 verification)
  - [x] Build `KioskPunchView` (pure components + `useTimeTracking` hook) — `apps/web-kiosk/src/views/KioskPunchView` (2026-09-09 verification)
  - [x] Build `KioskPage` (route-level, app shell) — `apps/web-kiosk/src/pages/KioskPage.tsx` (2026-09-09 verification)
  - [x] Implement staff picker (list or tile-based per kiosk UX) — `apps/web-kiosk/src/views/StaffPickerView` + `components/StaffPickerTile` (2026-09-09 verification)
  - [x] Implement PIN entry + clock-in/out/break flow — `KioskPunchView`/`PinPad`/`ClockActionButton`/`ActiveShiftPanel` (2026-09-09 verification)
  - [x] Handle device revocation signal (`device.revoked` WS event) + force re-enrollment prompt — `apps/web-kiosk/src/contexts/DeviceContext.tsx` (2026-09-09 verification)

- [x] **Testing**
  - [x] `payroll-adjustment.calculator.spec.ts` (unit): table-driven tests for each `RoundingDirection`, grace-period edges, auto-deduct threshold, no-policy case — confirmed present with dedicated `describe` blocks for UP/DOWN/NEAREST, the grace-period boundary sweep, explicit-break-vs-auto-deduct precedence, exact-threshold boundary, and the no-policy case (2026-09-09 verification)
  - [x] `timelog-correction.e2e-spec.ts`: correction recomputes correctly, pre-correction values in history, cross-restaurant rejection (404) — implemented as the `PATCH /timelogs/:id/correct` describe block inside `apps/api/test/timelogs.e2e-spec.ts` (same coverage, different filename) (2026-09-09 verification)
  - [x] `abandoned-shift.e2e-spec.ts`: alert fires once, auto-close sets `clockOutAt`/`paidMinutes`/`autoClosedAt`, visible in history — `apps/api/test/abandoned-shift.e2e-spec.ts` (2026-09-15 verification)
  - [x] `double-clockin.e2e-spec.ts`: concurrent clock-in resolves one 201 and one 409 (partial unique index) — implemented as a case inside `apps/api/test/timelogs.e2e-spec.ts` ("409s a second clock-in while one is already open") (2026-09-09 verification)
  - [x] `weekly-hour-cap.e2e-spec.ts`: clock-out at/past cap fires alert + audit, no `paidMinutes` alteration, no alert if cap unset — `apps/api/test/weekly-hour-cap.e2e-spec.ts` (2026-09-15 verification)
  - [x] Payroll report accuracy: JSON + CSV agreement, no independent recomputation — `apps/api/test/payroll-report.e2e-spec.ts` (2026-09-15 verification)
  - [x] Open question resolution: rounding/grace interaction validated against real payroll example — see TDD §8.1 revision note (2026-09-09); DTO-layer fix (`gracePeriodMinutes ≤ floor(increment/2)`, `GracePeriodWithinRoundingIncrementConstraint` on `UpsertPayrollPolicyRequestDto`) landed and reviewer-confirmed fail-closed, plus the calculator-level boundary test (`grace=7` at `increment=15`, remainder 7→floor/8→ceil sweep) in `payroll-adjustment.calculator.spec.ts`
  - [x] Open question resolution: PIN uniqueness scope decision (bcrypt salt per-call collision risk) — resolved per the FEATURE_DESIGN.md decision above (accept collisions, disambiguate via staff-picker at kiosk, TDD §17a); implemented (`StaffPickerView`/`StaffPickerTile` in `web-kiosk`) and tested (`cross-restaurant-isolation.e2e-spec.ts`: "two staff in same restaurant can have the same PIN (collision accepted per TDD §17a)", "same PIN can exist in different restaurants") (2026-09-09 verification)

---

## Phase 6: Reporting & Dashboards

### Scope
- Payroll reports (JSON + CSV export)
- Dashboard summary counters (open shifts, unclosed logs, pending corrections, active staff)
- Date-range queries (capped at 1 year)
- Restaurant and company-level scoping

### Tasks

- [x] **Backend Implementation**
  - [x] Implement `ReportingService` (read-only, aggregates existing `TimeLog` truth) — `apps/api/src/reporting/reporting.service.ts` (2026-09-09 verification)
  - [x] Implement `GET /restaurants/:id/reports/payroll?startDate&endDate` (JSON) — `reporting.controller.ts` (2026-09-09 verification)
  - [x] Implement `GET /restaurants/:id/reports/payroll/export.csv?startDate&endDate` (CSV stream via `StreamableFile`) — `reporting.controller.ts` (2026-09-09 verification)
  - [x] Implement `GET /companies/:id/reports/dashboard` (summary counters) — `reporting.controller.ts` (2026-09-09 verification)
  - [x] Implement cursor-based Prisma query for large CSV exports (streaming, no materialization) — `ReportingService.streamPayrollReportCsvLines`/`streamPayrollReportRows` are async generators (2026-09-09 verification)
  - [x] Apply `OWNER`/`MANAGER` role scoping (own restaurants only for `MANAGER`) — `reporting.controller.ts`'s `assertManagerAccessToRestaurant` + `getDashboardSummary`'s null-vs-restaurantIds split for `OWNER`/`MANAGER` (2026-09-09 verification)

- [x] **Frontend Implementation (`web-admin`)**
  - [x] Build `PayrollReportTable` component (pure, `DataTable` configured) — `apps/web-admin/src/components/PayrollReportTable` (2026-09-09 verification)
  - [x] Build `DashboardStatsGrid` component (pure, `StatTile` configured) — `apps/web-admin/src/components/DashboardStatsGrid` (2026-09-09 verification)
  - [x] Build `ReportDateRangePicker` component (pure, `FormField` family) — `apps/web-admin/src/components/ReportDateRangePicker` (2026-09-09 verification)
  - [x] Build `PayrollReportView` (date-range state + fetch + export button) — `apps/web-admin/src/views/PayrollReportView` (2026-09-09 verification)
  - [x] Build `PayrollReportPage` (route: `/restaurants/:restaurantId/reports/payroll`) — `apps/web-admin/src/pages/PayrollReportPage`, routed in `App.tsx` (2026-09-09 verification)
  - [x] Build `DashboardPage` (route: `/companies/:companyId/dashboard`) — implemented as `DashboardSummaryPage` at `/companies/:companyId/reports/dashboard` (same feature, different route/name) (2026-09-09 verification)
  - [x] Implement `useReporting` hook (fetch JSON, fetch CSV via authenticated blob download) — `apps/web-admin/src/hooks/useReporting.ts` (moved out of `views/DashboardSummaryView` in a later refactor; 2026-09-17 verification)
  - [x] Implement CSV download via `URL.createObjectURL` + synthetic `<a download>` click — `useReporting.ts` (2026-09-09 verification)

- [x] **Testing**
  - [x] `payroll-report.e2e-spec.ts`: JSON/CSV row agreement, no recomputation, `MANAGER` restaurant scoping — `apps/api/test/payroll-report.e2e-spec.ts` (2026-09-15 verification)
  - [x] Date-range capping (>1 year rejected with 400) — covered by `apps/api/test/payroll-report.e2e-spec.ts` (2026-09-15 verification)
  - [x] Summary counter accuracy (open shifts, unclosed logs, etc.) — covered by `apps/api/test/payroll-report.e2e-spec.ts`'s dashboard-summary coverage (2026-09-15 verification)

---

## Phase 7: Platform Admin Console

### Scope
- Cross-company company list + suspend/reinstate
- Audit log viewer (filterable by company/entityType)
- Feature flag administration UI (catalog + per-company overrides)

### Tasks

- [x] **Backend Implementation**
  - [x] Implement cross-company company list (`GET /platform/companies`) — `apps/api/src/platform-admin/platform-admin.controller.ts` (`@Controller('platform/companies')`) (2026-09-09 verification)
  - [x] Implement suspend/reinstate (`POST /platform/companies/:id/suspend`, `POST /platform/companies/:id/reinstate`) — same controller (2026-09-09 verification)
  - [x] Implement suspension check in `TenantGuard` (blocks login + kiosk punch for suspended companies) — now complete: `TenantGuard` (`apps/api/src/common/tenant/tenant.guard.ts`) blocks JWT-authenticated admin/owner/manager paths, confirmed by `auth.e2e-spec.ts`'s "403's a suspended company's owner"; kiosk punch is now also blocked — `DeviceAuthGuard` (`apps/api/src/devices/guards/device-auth.guard.ts`) calls the shared `CompanySuspensionService.assertNotSuspended(device.companyId)` before setting tenant context, fail-closed with a 403 before any tenant-scoped query runs (2026-09-15 verification)
  - [x] Implement cross-tenant audit log reader (`GET /platform/audit-log`, filterable) — `PlatformAuditLogController` (`apps/api/src/platform-admin/platform-admin.controller.ts`, `@Controller('platform/audit-log')`), backed by `PlatformAdminService.listAuditLog` (2026-09-15 verification)
  - [x] Already done in Phase 1: Feature flag CRUD

- [x] **Frontend Implementation (`web-platform`)**
  - [x] Build `CompanyRow` component (company list row + suspend/reinstate action) — `apps/web-platform/src/components/CompanyRow` (2026-09-09 verification)
  - [x] Build `FeatureFlagRow` component (catalog default + per-company override toggle) — `apps/web-platform/src/components/FeatureFlagRow` (2026-09-09 verification)
  - [x] Build `AuditLogEntryRow` component (renders one row + JSON metadata viewer) — `apps/web-platform/src/components/AuditLogEntryRow` (2026-09-15 verification)
  - [x] Build `CompanyManagementView` (list + suspend/reinstate confirm dialog) — implemented as `apps/web-platform/src/views/CompaniesView` (same feature, different name), uses `ConfirmDialog` for suspend/reinstate (2026-09-09 verification)
  - [x] Build `FeatureFlagAdminView` (catalog + overrides) — implemented as `apps/web-platform/src/views/FeatureFlagsView` (2026-09-09 verification)
  - [x] Build `AuditLogViewerView` (filterable, paginated) — `apps/web-platform/src/views/AuditLogViewerView`, composed with `useAuditLogViewer` hook, `AuditLogContext`, and `AuditLogPage` (2026-09-15 verification)
  - [x] Implement `useFeatureFlagAdmin` hook (read catalog + overrides, write overrides) — `apps/web-platform/src/hooks/useFeatureFlagAdmin.ts` (2026-09-09 verification)
  - [x] Add routes to `web-platform` app — `/`, `/login`, `/companies/:companyId/feature-flags`, `/audit-log` in `App.tsx` (2026-09-15 verification)

- [x] **Testing**
  - [x] Company suspension blocks owner/manager login (403 via `TenantGuard`) — `apps/api/test/auth.e2e-spec.ts` ("403's a suspended company's owner") (2026-09-09 verification)
  - [x] Company suspension blocks kiosk punch requests (403) — `apps/api/test/company-suspension.e2e-spec.ts` ("suspending a company rejects that company's OWNER session AND its kiosk devices with 403, and reinstating restores both immediately") (2026-09-15 verification)
  - [x] Company reinstatement restores both (same test run, no propagation delay) — same test as above, `company-suspension.e2e-spec.ts` (2026-09-15 verification)
  - [x] `PLATFORM_ADMIN` requests against suspended companies never blocked — `company-suspension.e2e-spec.ts` ("never blocks a PLATFORM_ADMIN request against a suspended company") (2026-09-15 verification)
  - [x] Feature flag override takes precedence over catalog default — `apps/api/test/feature-flags.e2e-spec.ts` ("override wins outright over plan/default") (2026-09-09 verification)
  - [x] Audit log cross-tenant visibility (platform-admin only) — `apps/api/test/platform-audit-log.e2e-spec.ts` (2026-09-15 verification)

---

## Billing Phases (B0–B4)

**Sequenced after Phase 1 (requires `Company` and Feature Flag system to exist)**

### Phase B0: Schema + Stripe Adapter — ✅ Complete (2026-09-09 verification; the two previously-open items below are now also closed as of 2026-09-15 verification)

- [x] **Implement `Plan`/`Subscription`/`Invoice`/`BillingEvent` schema**
  - [x] Add Prisma models per `BILLING_FDD.md` §4 — `prisma/schema.prisma` (also added `PaymentMethod`, the 5th model named in FDD §4's domain model but not in this checklist line)
  - [x] Ensure `companyId` denormalization for tenant scoping — `Subscription`/`Invoice`/`PaymentMethod` added to the Prisma tenant-scoping middleware's `TENANT_SCOPED_MODELS` (`apps/api/src/common/tenant/tenant-scoping.middleware.ts`) **and** given `ENABLE ROW LEVEL SECURITY` + `tenant_isolation` RLS policies (`prisma/migrations/20260909010000_add_billing_rls_policies/migration.sql`, added after an initial review pass caught the gap) — `Plan` (no `companyId`) and `BillingEvent` (nullable `companyId`, same precedent as `AuditLog`) correctly have neither
  - [x] Implement partial unique constraints (one active `Subscription` per company in `{TRIALING, ACTIVE, PAST_DUE}` status) — hand-edited SQL in `prisma/migrations/20260909000000_add_billing_b0_schema/migration.sql` (`uniq_one_active_subscription_per_company`); flagged per this project's migration hand-edit invariant
  - [x] **CLOSED 2026-09-15**: `tenant-isolation.e2e-spec.ts` now has a dedicated `describe('billing models (Subscription/Invoice/PaymentMethod) tenant isolation')` block covering cross-tenant RLS blocking/same-tenant allowing for `Subscription`/`Invoice` (2026-09-15 verification)

- [x] **Implement `PaymentProviderAdapter` interface**
  - [x] Define interface methods: `createCustomer`, `createCheckoutSession`, `cancelSubscription`, `changePlan`, `verifyWebhookSignature`, `parseWebhookEvent` — `packages/payment-providers/src/payment-provider.adapter.ts` (moved out of `apps/api/src/billing` in the B1 adapter-extraction refactor; 2026-09-17 verification)
  - [x] Define `NormalizedBillingEvent` types — same file, 7-member discriminated union

- [x] **Implement `StripeAdapter`**
  - [x] Implement all interface methods against Stripe SDK — `packages/payment-providers/src/providers/stripe/stripe.adapter.ts` (moved out of `apps/api/src/billing` in the B1 adapter-extraction refactor; 2026-09-17 verification)
  - [x] Implement webhook signature verification (HMAC) — `stripe.webhooks.constructEvent`
  - [x] Map Stripe events to `NormalizedBillingEvent` — 7 event types mapped, unmapped types throw rather than guess

- [x] **Implement `BillingService` + `PlanContextResolver` integration**
  - [x] `FeatureFlagService` already resolves via `PlanContextResolver` (this predates this B0 pass — done in the core Phase 1 feature-flags work, verified still passing unchanged)
  - [x] `PlanContextResolver` interface already exists in `feature-flags` module (same — predates this pass)
  - [x] `NoopPlanContextResolver` remains registered as `AppModule`'s default (verified unchanged) — `apps/api/src/billing/billing-plan-context.resolver.ts` adds the real `BillingPlanContextResolver` implementation and `apps/api/src/billing/billing.service.ts` adds `BillingService`, both unit-tested, but:
  - [x] **CLOSED 2026-09-15**: `BillingModule`/`BillingPlanContextResolver` is now wired into `AppModule`/`FeatureFlagsModule`'s `PLAN_CONTEXT_RESOLVER` token via a dedicated composition module, `apps/api/src/common/plan-context-resolver.module.ts` (`FeatureFlagsModule` imports `PlanContextResolverModule`, which `useExisting`-aliases `PLAN_CONTEXT_RESOLVER` to `BillingModule`'s `BillingPlanContextResolver` instance — keeps `feature-flags` from importing `billing` directly, TDD §7.1) (2026-09-15 verification)
  - [x] **RESOLVED (product-owner, 2026-09-09) and now implemented (2026-09-15 verification)**: the previously-open TRIALING-vs-ACTIVE tension between TDD §7.4 and BILLING_FDD §7 is decided and documented in both docs — status branches on the resolved plan's `trialDays`, not on whether `requestedPlanKey` was given: `trialDays > 0` → `TRIALING`/`trialEndsAt = now + plan.trialDays`; `trialDays = 0` (FREE's case, always) → `ACTIVE`/`trialEndsAt = null`. The listener is now implemented — `apps/api/src/billing/company-created.listener.ts` (`@OnEvent('company.created')`), created via `AuthService.signup` now `await`ing `eventEmitter.emitAsync('company.created', ...)` (race-condition-free, `apps/api/src/auth/auth.service.ts`) — and covered by `company-created.listener.spec.ts`.

- [x] **Testing**
  - [x] Stripe adapter contract suite (all methods return expected types) — `packages/payment-providers/src/providers/stripe/stripe.adapter.spec.ts` (moved out of `apps/api/src/billing` in the B1 adapter-extraction refactor; 2026-09-17 verification), 17 tests, mocked Stripe SDK
  - [x] Feature flag resolution: override → plan.featureKeys → catalog default — pre-existing `apps/api/src/feature-flags/feature-flag.service.spec.ts`, re-verified passing unchanged
  - [x] Test-double `PlanContextResolver`: `{ hasActivePlan: true, featureKeys: [] }` does NOT enable `Feature.defaultEnabled=true` features — same file, existing test; also added an equivalent assertion in `billing-plan-context.resolver.spec.ts` for the real resolver

---

### Phase B1: Razorpay Adapter + Provider Selection — ✅ Complete (2026-09-15 verification)

- [x] **Implement `RazorpayAdapter`**
  - [x] Implement all interface methods against Razorpay SDK — `packages/payment-providers/src/providers/razorpay/razorpay.adapter.ts` (adapters were extracted out of `apps/api/src/billing` into a shared `@shift-tracker/payment-providers` package alongside `StripeAdapter`, per the `refactor(billing): extract payment-provider adapters` commit)
  - [x] Normalize proration behavior (Razorpay downgrades effective at period end) — same adapter file
  - [x] Implement webhook signature verification (HMAC-SHA256) — same adapter file

- [x] **Implement per-company provider selection**
  - [x] Add `Company.paymentProvider` field — `prisma/schema.prisma` (`paymentProvider PaymentProvider @default(STRIPE)`)
  - [x] Implement `PaymentProviderFactory` (resolves adapter per company) — `apps/api/src/billing/payment-provider.factory.ts`
  - [x] Implement Platform Admin UI to set provider at signup (regional default) — `apps/web-platform/src/components/CompanyRow`/`useCompanyAdmin`/`companyAdminService.ts`, backed by `packages/types/src/platform-admin/update-payment-provider.dto.ts` and `PlatformAdminService.updatePaymentProvider`

- [x] **Testing**
  - [x] Razorpay adapter contract suite (run same tests as Stripe, both providers must pass identically) — `packages/payment-providers/src/payment-provider.adapter.contract.spec.ts` runs the shared contract suite against both `StripeAdapter` and `RazorpayAdapter`
  - [x] Proration differences are normalized in adapter, not core logic — same contract suite
  - [x] Dual-provider scenario: companies on different providers coexist — `apps/api/src/billing/payment-provider.factory.spec.ts` ("resolve('STRIPE')"/"resolve('RAZORPAY')" both resolve correctly per-company via `forCompany()`)

---

### Phase B2: Webhook Processing + Lapse/Downgrade — ✅ Complete (2026-09-15 verification)

- [x] **Implement webhook routes**
  - [x] `POST /billing/webhooks/stripe` — `apps/api/src/billing/billing-webhooks.controller.ts`
  - [x] `POST /billing/webhooks/razorpay` — same controller
  - [x] Each: verify signature → insert `BillingEvent` (idempotency via unique constraint) → enqueue `ProcessBillingEventJob` — delegated to `BillingWebhookService` (`@shift-tracker/webhooks`'s `BaseWebhookService`), covered by `apps/api/test/billing-webhooks.e2e-spec.ts`

- [x] **Implement `ProcessBillingEventJob` BullMQ processor** — `packages/queue/src/billing-event/billing-event.processor.ts` + `apps/api/src/billing/billing-event.handler.ts`
  - [x] Handle `SUBSCRIPTION_CREATED` (set `status=TRIALING`, `trialEndsAt`) — `billing-event.handler.ts`
  - [x] Handle `SUBSCRIPTION_UPDATED` (update period dates) — same file
  - [x] Handle `SUBSCRIPTION_CANCELED` (set `status=CANCELED`) — same file
  - [x] Handle `INVOICE_PAID` (create/update `Invoice`) — same file
  - [x] Handle `INVOICE_PAYMENT_FAILED` (mark failed, resolve to FREE tier on final failure) — same file
  - [x] Handle `TRIAL_WILL_END` (emit notification event, if needed) — `billing-event.handler.ts`'s `TRIAL_WILL_END` case, covered by `billing-event.handler.spec.ts`'s `TRIAL_WILL_END` describe block
  - [x] Ensure `Feature Flag` resolution falls back to FREE tier on canceled subscription — `BillingPlanContextResolver` (2026-09-09 verification, re-confirmed unchanged)

- [x] **Implement trial-expiry + dunning monitoring**
  - [x] BullMQ job: find subscriptions with `trialEndsAt <= now` and `status=TRIALING` → emit event/notify — `packages/queue/src/billing-event/billing-event.processor.ts`'s repeatable `TRIAL_EXPIRY_SCAN_JOB_NAME` job (`{ repeat: { every: TRIAL_EXPIRY_SCAN_INTERVAL_MS } }`), backed by `billing-event.handler.ts`'s trial-expiry scan method
  - [x] Track lapse/downgrade: canceled sub → company gets `FREE` plan features — `apps/api/test/billing-lapse.e2e-spec.ts`

- [x] **Testing**
  - [x] `billing-lapse.e2e-spec.ts`: canceled subscription → no data deletion, AI scheduling disabled, reporting reads same real `TimeLog` truth — `apps/api/test/billing-lapse.e2e-spec.ts` (named `billing-lapse`, not `payroll-report`, since it's specifically about the lapse/downgrade behavior)
  - [x] Webhook idempotency: replaying identical payload twice does not double-process — `apps/api/test/billing-webhooks.e2e-spec.ts`
  - [x] Feature flag resolution: canceled sub → `FREE.featureKeys` resolution — `apps/api/test/billing-lapse.e2e-spec.ts` / `billing-plan-context.resolver.spec.ts`

---

### Phase B3: Billing Settings UI — ✅ Complete (2026-09-15 verification)

- [x] **Frontend Implementation (`web-admin`)**
  - [x] Build billing settings page (visible to `OWNER` only) — `apps/web-admin/src/pages/BillingSettingsPage`, `apps/web-admin/src/views/BillingSettingsView`
  - [x] Display current plan, usage against limits, invoice history — `BillingSettingsView.tsx` + `PlanSummaryCard` component
  - [x] Implement "change plan" → hosted checkout redirect — `useBillingSettings.ts` / `billingService.ts`, backed by `packages/types/src/billing/checkout-response.dto.ts`
  - [x] Implement "cancel" → hosted portal redirect — same hook/service
  - [x] Add to app navigation (settings/billing) — `BillingSettingsPage` routed in `App.tsx`

- [x] **Testing**
  - [x] Plan change redirects to provider's hosted checkout — `useBillingSettings.test.tsx`
  - [x] Cancel action acknowledged in UI + reflected in subscription status — `BillingSettingsPage.test.tsx`
  - [x] Only `OWNER` can access billing settings — `BillingSettingsPage.test.tsx`

---

### Phase B4: Trial Expiry + Dunning Visibility — ✅ Complete (2026-09-15 verification)

- [x] **Backend**
  - [x] Implement trial-expiry notification events — `billing-event.handler.ts`'s trial-expiry-scan repeatable job (see Phase B2 above)
  - [x] Implement dunning status computation (past-due, final notice, etc.) — `apps/api/src/billing/billing-dunning.util.ts`, unit-tested in `billing-dunning.util.spec.ts`

- [x] **Frontend**
  - [x] Add read-only dunning-status banners to key admin pages (during PAST_DUE) — `apps/web-admin/src/components/DunningBanner`, driven by `apps/web-admin/src/hooks/useDunningStatus.ts`, wired into `AdminShellView.tsx`
  - [x] Show trial-expiry countdown in billing settings — `apps/web-admin/src/components/PlanSummaryCard` (used in `BillingSettingsView.tsx`)

---

## Infrastructure & Operational Tasks

### Core Infrastructure (Pre-Phase 1)

- [x] **Monorepo scaffold** (Turborepo, pnpm, Node 24)
- [x] **Prisma schema** (15 models, 7 enums)
- [x] **Docker Compose** (PostgreSQL, Redis, Adminer)
- [x] **CI/CD** (GitHub Actions, affected-graph filtering)
- [x] **ESLint v9** (flat config, banned-terminology enforcement)

### AWS Infrastructure Setup (Before Phase 1 ships to production)

- [ ] **AWS Account Setup**
  - [ ] VPC with public/private subnets (two-tier networking)
  - [ ] NAT gateways in public subnets
  - [ ] Security groups: ALB, Fargate tasks, RDS, ElastiCache

- [ ] **Compute**
  - [ ] ECS Fargate cluster
  - [ ] Application Load Balancer (ALB)
  - [ ] Task definition for `apps/api` (CPU/memory allocation, logging)
  - [ ] Auto-scaling policy (CPU/memory/request-count targets)

- [ ] **Data**
  - [ ] RDS PostgreSQL instance (Multi-AZ in production)
  - [ ] Daily snapshots, 7-day retention, point-in-time recovery
  - [ ] ElastiCache Redis (primary + replica)

- [ ] **Secrets**
  - [ ] AWS Secrets Manager setup
  - [ ] Store: DB credentials, JWT signing keys, payment-provider keys (Stripe/Razorpay)
  - [ ] Fargate task role with permissions to read secrets

- [ ] **Static Hosting**
  - [ ] S3 buckets for each frontend (`web-kiosk`, `web-admin`, `web-platform`)
  - [ ] CloudFront distributions (one per bucket, caching headers)
  - [ ] Origin access control (S3 ↔ CloudFront only)

- [ ] **Email Delivery**
  - [ ] AWS SES account setup
  - [ ] Domain authentication (SPF, DKIM, DMARC for sending subdomain)
  - [ ] Request production access (exits sandbox mode)
  - [ ] SNS topic for bounce/complaint notifications
  - [ ] Subscribe BullMQ worker to SNS topic

- [ ] **CI/CD**
  - [ ] ECR repositories for `apps/api` Docker image
  - [ ] GitHub Actions workflows:
    - [ ] `apps/api`: build → ECR push → ECS rolling deploy
    - [ ] `apps/web-*`: build → S3 sync → CloudFront invalidation
  - [ ] Environment variables for dev/staging/production

- [ ] **Observability**
  - [ ] CloudWatch Logs group setup (log retention policy per environment)
  - [ ] CloudWatch Alarms for:
      - [ ] Fargate CPU/memory utilization
      - [ ] RDS storage/connection count
      - [ ] ALB error rates (5xx)
      - [ ] Application-level errors (via Pino logs)
  - [ ] CloudWatch dashboards (service metrics overview)

- [ ] **Monitoring & Alerting**
  - [ ] SNS topic for CloudWatch Alarms → email/SMS
  - [ ] PagerDuty integration (if on-call rotation exists)

### Database Migrations & Setup

- [x] **Postgres role creation** (Phase 1 closeout) — `docker/init-app-role.sh` (2026-09-18 verification)
  - [x] Create non-superuser app role — `shift_tracker_app` role, `LOGIN`/`NOINHERIT`, no `BYPASSRLS`
  - [x] Grant explicit `SELECT/INSERT/UPDATE/DELETE` on tenant-scoped tables — via `GRANT ALL PRIVILEGES ON ALL TABLES`/`ALTER DEFAULT PRIVILEGES` in `docker/init-app-role.sh`
  - [x] Test: `tenant-isolation.e2e-spec.ts` confirms role lacks `BYPASSRLS`

- [x] **RLS policy deployment** — `prisma/migrations/*_add_rls_policies/migration.sql` and successors (2026-09-18 verification)
  - [x] Already designed in `TECHNICAL_DESIGN.md` §4.2
  - [x] Verify policies on all tenant-scoped tables — `tenant-isolation.e2e-spec.ts` + the billing-models RLS describe block (2026-09-15 verification)

- [x] **Partial unique index migrations** (hand-edited SQL) — all four confirmed present in `prisma/migrations/0_init/migration.sql` (2026-09-18 verification)
  - [x] `PayrollAdjustmentPolicy`: one COMPANY-scope row per company — `uniq_company_scope_policy`
  - [x] `PayrollAdjustmentPolicy`: one RESTAURANT-scope row per restaurant — `uniq_restaurant_scope_policy`
  - [x] `DeviceEnrollmentCode`: unique code per restaurant while unconsumed — `uniq_active_enrollment_code`
  - [x] `TimeLog`: one open `TimeLog` per staff member — `uniq_one_open_timelog_per_staff`; the duplicate `CREATE UNIQUE INDEX` in `20260908190000_add_timelog_open_shift_unique_index` (redundant with `0_init`, broke a from-empty `migrate deploy`) was made idempotent (2026-09-17 fix, PR #2)

### Deployment Preparation

- [ ] **Environment configuration**
  - [ ] Separate RDS instances + VPCs (dev/staging/production)
  - [ ] Environment-specific Secrets Manager secrets
  - [ ] GitHub Actions secrets (AWS credentials, etc.)

- [ ] **Backwards compatibility & migration**
  - [ ] Legacy Firestore app → Shift Tracker SaaS: no data migration path (greenfield build)
  - [ ] Phase-by-phase feature rollout (feature flags gate new capabilities)

---

## Open Questions & Known Gaps

### Technical Questions

**FEATURE_DESIGN.md**
- [x] **PIN uniqueness enforcement (DECIDED 2026-09-08):** Accept PIN collisions, disambiguate via staff-picker at kiosk. See TDD §17a for rationale. → Unblocks Phase 2

**TECHNICAL_DESIGN.md**
- [x] **Rounding/grace interaction (DECIDED 2026-09-09):** Worked example validation found `gracePeriodMinutes` is a documented no-op for every realistic config (`grace ≤ increment/2`) and a real ordering bug for `grace > increment/2` (ceil silently wins the overlap, contradicting the floor-grace clause and plain nearest). Fix is at the DTO layer, not the formula: reject `gracePeriodMinutes > floor(increment/2)` on `PayrollAdjustmentPolicy` create/update. `applyRounding` itself is unchanged. See TDD §8.1 revision note (2026-09-09). → DTO bound check landed (reviewer-confirmed fail-closed) plus the calculator-level boundary test at the now-max-valid `grace=7`/`increment=15`; Phase 5 final QA unblocked
- [ ] **`AsyncLocalStorage` vs. Nest `REQUEST`-scoped providers:** Both work; trade-off between performance (avoid DI resolution per request) vs. care that context is set before Prisma middleware runs. → Prototype both in Phase 0, decide before Phase 1 ships

**FRONTEND_TECHNICAL_DESIGN.md**
- [ ] **zod/class-validator duplication:** Validation rules (not just shapes) can drift between backend and frontend. Build codegen? → Revisit if real bugs surface; don't speculate now.
- [ ] **Virtualization library choice:** `@tanstack/react-virtual` vs. `react-window` for `TimeLogRow`'s complex rendering. → Benchmark during Phase 6 reporting work.
- [ ] **Scaffolding tool:** `plop` assumed; decide alongside Phase 0 monorepo scaffold.
- [ ] **Frontend error reporting:** Sentry vs. logging-proxy for error capture? → Decide before Phase 1 ships real error paths.

**BILLING_FDD.md**
- [ ] **Tax computation depth:** VAT/GST correctness beyond provider defaults. → Out of scope v1; revisit before EU/CA go-to-market.
- [ ] **Annual-plan proration edge cases:** Mid-year downgrade on yearly billing interval. → Out of scope v1.
- [ ] **Enterprise custom pricing:** Manually-managed `Subscription` row with no live provider link. → Out of scope v1.
- [ ] **Third payment provider:** Currently designed for Stripe + Razorpay only. Interface supports a third; build when needed.
- [ ] **Plan-tiered usage quotas:** Flat per-company safety-net limit now (§12); differentiated quotas per plan tier after real usage data exists. → Revisit Phase B4+.
- [ ] **India data residency (DPDP Act):** Razorpay as payment provider does not satisfy India data-residency expectations for underlying app data. → Open item in INFRASTRUCTURE_FDD §12 as well; revisit before selling into India.

**INFRASTRUCTURE_FDD.md**
- [ ] **Multi-region / disaster recovery:** Not designed now. → Revisit if HA/DR becomes a requirement.
- [ ] **APM/tracing vendor choice:** Explicitly deferred. Add once distributed tracing is actually needed. → Open item; no work now.
- [ ] **RDS read replica:** Trigger threshold unknown; add when read-load data exists to justify it. → Open item; monitor performance.
- [ ] **BullMQ worker process split:** Decide before Phase 5 (AI scheduling) carries real traffic. Run in-process in dev; separate Fargate task in production? → Blocks Phase 5 pre-production readiness.
- [ ] **India data residency (DPDP Act):** Same as BILLING_FDD §14. Likely a second AWS region (`ap-south-1`) with per-company region assignment at signup. → Revisit before India go-to-market.

### Product Design Gaps (Out of Scope v1, but flagged)

**FEATURE_DESIGN.md §3**
- [ ] **Jurisdiction-specific overtime/meal-break rules:** California daily >8hr overtime, state-specific meal breaks. Only flat weekly cap + uniform rounding in v1. → Revisit before selling into compliance-heavy jurisdictions.
- [ ] **GDPR/CCPA data lifecycle:** Export, right-to-erasure, retention limits for departed staff/canceled companies. Only soft-delete (`isDeleted`) now. → Revisit before EU/CA go-to-market.
- [ ] **MFA for Owner/Manager/Platform Admin:** Single-factor auth only v1. → Deliberate v2 decision (accounts carry PII + payroll data).
- [ ] **Payroll period locking:** No "closed period" concept; corrections possible at any time, including after CSV export. Revisit if reconciliation-after-export is a customer pain point. → Deferred; no half-solutions.
- [ ] **Multiple breaks per shift:** Only one break window per `TimeLog`. Two breaks = two separate clock-in/clock-out cycles. → Revisit if customers need multi-break tracking.
- [ ] **Data migration from legacy Firestore app:** Greenfield build; no import path from `sites`/`staff`/`shifts`/`timeLogs` Firestore collections.

---

## Testing Checklist (All Phases)

### Phase 1 (Current)
- [x] Auth flow e2e tests (59/62 passing)
- [x] Company/membership CRUD tests
- [x] Platform Admin cross-tenant tests
- [x] Feature Flag override tests
- [x] Email delivery (mock/console adapter)

### Phases 2–7
- [x] Restaurant/Staff CRUD + cross-tenant isolation — `restaurant-crud.e2e-spec.ts`, `staff-crud.e2e-spec.ts`, `cross-restaurant-isolation.e2e-spec.ts` (2026-09-09 verification)
- [x] Device enrollment + trust verification — `device-trust.e2e-spec.ts` (2026-09-09 verification)
- [x] Shift scheduling + AI generation (mock Gemini) — `shifts.e2e-spec.ts`, `schedules-ai.e2e-spec.ts`, `gemini-http-schedule.client.spec.ts` (2026-09-09 verification)
- [x] Payroll computation (all rounding directions, grace periods, auto-deduct) — `payroll-adjustment.calculator.spec.ts` (2026-09-09 verification)
- [x] Manual correction + audit trail — `timelogs.e2e-spec.ts`'s `PATCH /timelogs/:id/correct` describe block (2026-09-09 verification)
- [x] Abandoned-shift alerts + safety-net auto-close — `apps/api/test/abandoned-shift.e2e-spec.ts` (2026-09-15 verification)
- [x] Weekly hour cap alerts — `apps/api/test/weekly-hour-cap.e2e-spec.ts` (2026-09-15 verification)
- [x] Reporting (JSON/CSV agreement, no recomputation) — `apps/api/test/payroll-report.e2e-spec.ts` (2026-09-15 verification)
- [x] Real-time WebSocket events (staff, shift, timelog, device, schedule) — `staff.updated` (`staff-list-websocket.e2e-spec.ts`), plus `shift.published`, `schedule.ai_job.completed`, `schedule.ai_job.failed`, `timelog.updated`, `timelog.abandoned_alert`, `timelog.weekly_cap_alert`, `device.revoked` all now covered by `apps/api/test/realtime-events.e2e-spec.ts` (7 events) (2026-09-15 verification)
- [x] Rate limiting (PIN, enrollment, AI generation, invite, login, password-reset) — PIN/enrollment/AI-generation/login as before, and invite-send + password-reset are now covered by `apps/api/test/rate-limits.e2e-spec.ts` (2026-09-15 verification)
- [x] Company suspension + reinstatement — login-blocking (`auth.e2e-spec.ts`) plus reinstatement-restores-access, kiosk-punch-blocking, and `PLATFORM_ADMIN` bypass now all covered by `apps/api/test/company-suspension.e2e-spec.ts` (2026-09-15 verification)
- [x] Double clock-in prevention (partial unique index) — `timelogs.e2e-spec.ts` ("409s a second clock-in while one is already open") (2026-09-09 verification)
- [x] Multi-restaurant staff/manager isolation — `cross-restaurant-isolation.e2e-spec.ts` ("manager sees staff only from managed restaurants") (2026-09-09 verification)
- [x] Audit log visibility (per-company + per-restaurant scoping) — `company-audit-log.e2e-spec.ts` + `cross-restaurant-isolation.e2e-spec.ts` ("manager sees audit logs only for their restaurants") (2026-09-09 verification)
- [x] Team member invites + revocation — `invite-flow.e2e-spec.ts` (send, accept, co-owner removal) (2026-09-09 verification)

### Billing Phases (B0–B4)
- [x] Adapter contract suite (Stripe + Razorpay, identical behavior) — `packages/payment-providers/src/payment-provider.adapter.contract.spec.ts` (2026-09-15 verification)
- [x] Webhook idempotency (unique constraint mechanism) — `apps/api/test/billing-webhooks.e2e-spec.ts` (2026-09-15 verification)
- [x] Lapse/downgrade → Feature Flag resolution — `apps/api/test/billing-lapse.e2e-spec.ts` (2026-09-15 verification)
- [x] Subscription state transitions (TRIALING → ACTIVE → CANCELED) — `apps/api/test/billing.e2e-spec.ts` (2026-09-15 verification)

---

## Monitoring & Known Limitations

### Performance
- **Payroll computation:** P95 < 150ms per `computePaidMinutes()` call (kiosk clock-in latency constraint).
- **Report export:** Streaming cursor-based Prisma query for large CSV exports (no materialization).
- **WebSocket event coalescing:** ~250ms debounce to bound re-render frequency on busy kiosks.

### Security
- **Tenant isolation:** Defense-in-depth (Prisma middleware + RLS policies) — never fail-open.
- **Cross-tenant access:** Always returns 404, never 403 (existence itself isn't disclosed).
- **Device token revocation:** Immediate (no propagation delay tolerated in tests).
- **PIN/password hashing:** bcrypt cost-12 for passwords, cost-8 for PINs (latency trade-off justified by PIN search space).
- **Rate limiting:** PIN attempts, enrollment, AI generation, invites, login, password reset — all backed by Redis rolling-window counters.

### Compliance & Legal
- **Banned terminology:** Enforce across codebase (ESLint rule). No `tamper`, `fabricate`, `manipulate`, `spoof`, `forge`, `falsify`, `doctor`, `rig`, `deceive`, `fake`, `counterfeit` anywhere.
- **One real value, never hidden:** No divergent versions of the same data per role. Caps/limits are visibility signals, never silent alterations of what's paid.
- **Audit trail:** Every write to tenant-owned entities + system-initiated changes (auto-close, alerts) captured in `AuditLog`.

---

## Success Criteria

### Phase 1 Completion ✅
- [x] 59+ e2e tests passing
- [x] Tenant isolation verified (Prisma + RLS)
- [x] Feature flags functional (override → default resolution)
- [x] Email delivery (SES or mock adapter)
- [x] Platform Admin bootstrap

### Phase 2–7 Checkpoints
- **Phase 2:** Restaurant/Staff CRUD + tenant isolation verified
- **Phase 3:** Device tokens verified on kiosk punch
- **Phase 4:** AI schedule generation + rate limiting verified
- **Phase 5:** Payroll computation + alerts verified against real examples
- **Phase 6:** Report generation accuracy (JSON/CSV agreement)
- **Phase 7:** Platform Admin feature-flag override functional

### Billing Phases (B0–B4) Checkpoints
- **B0:** Stripe adapter contract suite passing
- **B1:** Razorpay adapter contract suite passing (same tests as Stripe)
- **B2:** Webhook idempotency + lapse/downgrade verified
- **B3:** Billing settings UI functional + hosted checkout integration working
- **B4:** Trial expiry + dunning visibility on admin pages

### Pre-Production Readiness
- [ ] All e2e tests passing (backend + frontend)
- [ ] Performance benchmarks met (clock-in P95 < 150ms)
- [ ] AWS infrastructure deployed + tested (all three environments)
- [ ] Email delivery verified (SES sandbox → production access)
- [ ] Secrets Manager + CI/CD integration working
- [ ] Database backups + RLS policies verified
- [ ] BullMQ worker split decision made (in-process dev vs. separate task production)
- [ ] Observability configured (CloudWatch Logs, Alarms, dashboards)

---

## Legend

- ✅ = Complete
- [ ] = Pending
- → = Blocked by / Depends on
- **Bold text** = Critical path / Blocking item

---

## References

- `docs/FEATURE_DESIGN.md` (FDD) — Product requirements
- `docs/TDD/TECHNICAL_DESIGN.md` (Backend TDD) — API surface, algorithms, testing
- `docs/TDD/FRONTEND_TECHNICAL_DESIGN.md` (Frontend TDD) — Component/hook layering
- `docs/BILLING_FDD.md` — Billing & subscription model
- `docs/INFRASTRUCTURE_FDD.md` — AWS deployment, secrets, observability
- `CLAUDE.md` (project instructions) — Non-negotiable invariants, banned terminology

---

*Last updated: 2026-09-15*  
*Maintained by: Development Team*  
*Review cycle: End of each phase*
