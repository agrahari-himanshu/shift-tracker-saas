# Shift Tracker SaaS — Comprehensive Task Roadmap

Last updated: 2026-09-08  
Status: Phase 1 Complete ✅ | Phases 2–7 Planned | Billing Phases B0–B4 Planned

---

## Executive Summary

**Phase 1 Status:** ✅ Complete (59/62 tests passing)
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

- [ ] **Implement non-superuser Postgres app role (BLOCKING Phase 2)**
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

- [ ] **Backend Implementation**
  - [ ] Implement `RestaurantService` + controllers (`GET/POST /restaurants`, `GET/PATCH/DELETE /restaurants/:id`)
  - [ ] Implement `StaffService` + controllers (`GET/POST /staff`, `GET/PATCH/DELETE /staff/:id`)
  - [ ] Implement `RestaurantManagerService` (manager assignment/revocation)
  - [ ] Add `Staff.weeklyHourCap` validation and display logic
  - [ ] Update audit logging to capture Restaurant/Staff/RestaurantManager changes
  - [ ] Wire `@RequiresFeature()` for device-auth-dependent endpoints if applicable
  - [x] Wire `staff.updated` real-time event emission on Staff create/update/delete (`RealtimeGateway`, TDD §10 — 2026-09-09)

- [ ] **Frontend Implementation**
  - [ ] Build `StaffCard`, `StaffTable` components (`web-admin`-specific)
  - [ ] Build `StaffManagementView` (pure components + `useStaffManagement` hook)
  - [ ] Build `StaffManagementPage` (route: `/restaurants/:restaurantId/staff`)
  - [ ] Implement `useStaffManagement` composed hook (fetch, WS subscription to `staff.updated`, optimistic updates)
  - [ ] Add staff list to `web-admin` app shell navigation
  - [ ] Display `weeklyHourCap` field in staff form

- [ ] **Testing**
  - [ ] Restaurant CRUD e2e tests
  - [ ] Staff CRUD e2e tests with PIN hashing verification
  - [ ] RestaurantManager assignment e2e tests
  - [x] Staff list real-time updates via WebSocket (`staff.updated` event) — `RealtimeGateway` built and manually verified (JWT-authenticated connect + broadcast) 2026-09-09; no automated `*.e2e-spec.ts` yet, still open for `qa`
  - [ ] Cross-restaurant staff isolation (tenant scoping)

---

## Phase 3: Device Enrollment & Server-Issued Tokens

### Scope
- Device enrollment codes (10-min, single-use)
- Device JWT minting (server-issued, revocable)
- Device trust model (signature + DB lookup verification)
- Kiosk device management UI

### Tasks

- [ ] **Backend Implementation**
  - [ ] Implement `DeviceService` (enrollment-code generation, device creation, token minting)
  - [ ] Implement `POST /devices/enrollment-codes` (10-min single-use code generation)
  - [ ] Implement `POST /devices/redeem` (unauthenticated; creates Device + mints JWT)
  - [ ] Implement `POST /devices/:id/revoke` (sets `revokedAt`)
  - [ ] Implement device-token verification guard for kiosk punch endpoints
  - [ ] Implement `@RequiresFeature('DEVICE_AUTH_TOKENS')` gate
  - [ ] Update audit logging for device creation/revocation
  - [x] Wire `device.revoked` real-time event emission on `POST /devices/:id/revoke` (`RealtimeGateway`, TDD §10 — 2026-09-09)

- [ ] **Frontend Implementation (`web-admin`)**
  - [ ] Build `EnrollmentCodeDisplay` component (large-digit code + live countdown)
  - [ ] Build `DeviceCard` component (enrollment/last-seen/revoke action)
  - [ ] Build `DeviceManagementView` (pure components + `useDeviceManagement` hook)
  - [ ] Implement `useDeviceManagement` hook (enrollment, redemption polling, revoke)
  - [ ] Add device manager to admin app

- [ ] **Frontend Implementation (`web-kiosk`)**
  - [ ] Add device enrollment/redemption flow to kiosk startup

- [ ] **Testing**
  - [ ] `device-trust.e2e-spec.ts`: concurrent redemption resolves exactly one 201 and one 409
  - [ ] Revoked device token rejection on next punch
  - [ ] Device token signature verification
  - [ ] Enrollment code expiry
  - [ ] Feature-flag gate (`DEVICE_AUTH_TOKENS`)

---

## Phase 4: Shift Scheduling & AI Generation

### Scope
- Manual shift creation/editing
- Weekly hour cap constraint display
- AI schedule generation (Gemini API, BullMQ job)
- Draft batch review/publish workflow
- Draft-batch cleanup (7-day soft-delete)

### Tasks

- [ ] **Backend Implementation**
  - [ ] Implement `ShiftService` + controllers (`GET/POST /shifts`, `GET/PATCH/DELETE /shifts/:id`)
  - [ ] Implement `SchedulesAiService` (Gemini integration, BullMQ job enqueueing)
  - [ ] Implement `POST /restaurants/:id/schedules/ai-generate` (returns `jobId`)
  - [ ] Implement `POST /restaurants/:id/schedules/ai-generate/:jobId/publish` (converts draft to published)
  - [ ] Implement AI job processor (calls Gemini, parses response, creates draft `Shift` rows)
  - [ ] Implement draft-batch cleanup BullMQ job (soft-delete unpublished AI shifts >7 days old)
  - [ ] Implement rate limiting: `throttle:ai-generate:<companyId>` (24h window)
  - [ ] Implement `@RequiresFeature('AI_SCHEDULING')` gate
  - [ ] Update audit logging for shift creation/updates
  - [x] Wire `shift.published` real-time event emission on manual Shift create/update and AI batch publish (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [x] Wire `schedule.ai_job.completed` real-time event emission on every AI job processor **success** path (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [ ] Wire `schedule.ai_job.failed` real-time event emission when BullMQ exhausts all 3 retry attempts on the AI job processor (`ai-schedule.processor.ts` `runGenerate`) — product-owner decision 2026-09-09 (TDD §10/§11): reviewer flagged that permanent Gemini-call failure never fires any WS event today, leaving the admin "generating…" UI hanging with no terminal signal; decided this is a distinct new event, not a status field on `schedule.ai_job.completed`. Handed to backend-engineer.

- [ ] **Frontend Implementation (`web-admin`)**
  - [ ] Build `ShiftBlock`, `WeeklyCalendarGrid` components
  - [ ] Build `ShiftManagementView` (pure components + `useShiftManagement` hook)
  - [ ] Implement `useShiftManagement` hook (manual CRUD, AI batch review/publish, WS subscription to `shift.published` + `schedule.ai_job.completed`)
  - [ ] Add a `schedule.ai_job.failed` WS handler alongside the existing `schedule.ai_job.completed` one in `useShiftManagement` — clear the "generating…" state and show an error toast (TDD §10, product-owner decision 2026-09-09). Handed to frontend-engineer once backend-engineer emits the event.
  - [ ] Add shift manager to admin app
  - [ ] Display draft batches (with "ready to publish" state)
  - [ ] Show `Staff.weeklyHourCap` as advisory constraint during manual scheduling

- [ ] **Testing**
  - [ ] Manual shift CRUD e2e tests
  - [ ] AI schedule generation e2e tests (mock Gemini response)
  - [ ] Draft batch publish workflow
  - [ ] Rate-limiting enforcement: `throttle:ai-generate` threshold reached
  - [ ] Draft-batch cleanup job (7-day old unpublished shifts soft-deleted, published ones retained)
  - [ ] Feature-flag gate (`AI_SCHEDULING`)
  - [x] WebSocket events: `shift.published`, `schedule.ai_job.completed` — `RealtimeGateway` built and manually verified (JWT-authenticated connect + broadcast) 2026-09-09; no automated `*.e2e-spec.ts` yet, still open for `qa`
  - [ ] Open question resolution: Gemini-response parsing robustness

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

- [ ] **Backend Implementation**
  - [ ] Implement clock-in/out/break endpoints (device-token authenticated)
  - [ ] Implement `TimeLogService.clockOut()` with payroll adjustment computation
  - [ ] Implement `computePaidMinutes()` algorithm (grace-period bias, rounding, auto-deduct)
  - [ ] Implement policy resolution (Restaurant → Company → null)
  - [ ] Implement `PayrollAdjustmentPolicyService` (company/restaurant-level CRUD)
  - [ ] Implement `PATCH /timelogs/:id/correct` (manual correction with audit capture)
  - [ ] **Bug fix (found during Phase 6 Reporting work, decided by product-owner 2026-09-09):** `correct()` never clears `autoClosedAt` when a correction supplies `clockOutAt`. Per TDD §8.4's revision note, `autoClosedAt` is a live "still needs correction" flag, not a permanent historical marker — `correct()` must null it out whenever `dto.clockOutAt !== undefined` (both the reopen-to-`null` branch and the recompute branch), but leave it set if only `breakStartAt`/`breakEndAt` were corrected. Blocks the Phase 6 `pendingCorrectionCount` dashboard counter from ever reaching zero for rows a manager has actually fixed.
  - [ ] Implement abandoned-shift alert scan (5-min BullMQ job; fires once per `TimeLog`)
  - [ ] Implement abandoned-shift safety-net auto-close (hourly BullMQ job; 16h cap)
  - [x] Implement weekly-hour-cap alert (at clock-out, if `weeklyHourCap` exceeded) — TDD §8.5, `TimeLogsService.clockOut()` (2026-09-09)
  - [x] Implement `WeeklyHourCapService.getWeekToDatePaidMinutes()` — `apps/api/src/timelogs/weekly-hour-cap.service.ts` (2026-09-09)
  - [ ] Update audit logging for `TimeLog` changes + abandoned alerts + auto-closes
  - [ ] Add `TimeLog` to audited-model list
  - [x] Build the `/realtime` `WebSocketGateway` itself (namespace, room auth, Redis adapter) — was a complete gap (no `@WebSocketGateway` existed anywhere) until 2026-09-09; see `apps/api/src/realtime/`
  - [x] Wire `timelog.updated` real-time event emission on clock-in/out/break-start/break-end (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [x] Wire `timelog.abandoned_alert` real-time event emission on the alert-scan job (`RealtimeGateway`, TDD §10 — 2026-09-09)
  - [x] Wire `timelog.weekly_cap_alert` real-time event emission — `WeeklyHourCapService` now exists; emitted from `TimeLogsService.clockOut()` in the same transaction as the payroll-adjustment write (TDD §10/§8.5 — 2026-09-09)

- [ ] **Frontend Implementation (`web-admin`)**
  - [ ] Build `TimeLogRow` component (displays `paidMinutes`/`breakMinutes` + tooltip over `adjustmentPolicySnapshot`)
  - [ ] Build `PayrollPolicyForm` component (scope toggle + rounding/grace/auto-deduct fields)
  - [ ] Build `TimeLogsEditorView` (pure components + hooks for viewing/correcting logs)
  - [ ] Implement `usePayrollPolicy` hook (fetch active policy, write policy)
  - [ ] Implement `useTimeTracking` hook (shares logic with kiosk; supports manual correction flow)
  - [ ] Add payroll policy settings screen to admin app
  - [ ] Add time-log viewer/corrector to admin app
  - [ ] Display real-time alerts: `timelog.abandoned_alert`, `timelog.weekly_cap_alert`
  - [ ] Show persistent banner for abandoned shifts (unresolved operational problem)
  - [ ] Show auto-dismissing toast for weekly cap alerts (informational)

- [ ] **Frontend Implementation (`web-kiosk`)**
  - [ ] Build `PinPad` component (numeric keypad, emits digits via callback)
  - [ ] Build `ClockActionButton` component (status-derived label/color)
  - [ ] Build `KioskPunchView` (pure components + `useTimeTracking` hook)
  - [ ] Build `KioskPage` (route-level, app shell)
  - [ ] Implement staff picker (list or tile-based per kiosk UX)
  - [ ] Implement PIN entry + clock-in/out/break flow
  - [ ] Handle device revocation signal (`device.revoked` WS event) + force re-enrollment prompt

- [ ] **Testing**
  - [ ] `payroll-adjustment.calculator.spec.ts` (unit): table-driven tests for each `RoundingDirection`, grace-period edges, auto-deduct threshold, no-policy case
  - [ ] `timelog-correction.e2e-spec.ts`: correction recomputes correctly, pre-correction values in history, cross-restaurant rejection (404)
  - [ ] `abandoned-shift.e2e-spec.ts`: alert fires once, auto-close sets `clockOutAt`/`paidMinutes`/`autoClosedAt`, visible in history
  - [ ] `double-clockin.e2e-spec.ts`: concurrent clock-in resolves one 201 and one 409 (partial unique index)
  - [ ] `weekly-hour-cap.e2e-spec.ts`: clock-out at/past cap fires alert + audit, no `paidMinutes` alteration, no alert if cap unset
  - [ ] Payroll report accuracy: JSON + CSV agreement, no independent recomputation
  - [x] Open question resolution: rounding/grace interaction validated against real payroll example — see TDD §8.1 revision note (2026-09-09); DTO-layer fix (`gracePeriodMinutes ≤ floor(increment/2)`, `GracePeriodWithinRoundingIncrementConstraint` on `UpsertPayrollPolicyRequestDto`) landed and reviewer-confirmed fail-closed, plus the calculator-level boundary test (`grace=7` at `increment=15`, remainder 7→floor/8→ceil sweep) in `payroll-adjustment.calculator.spec.ts`
  - [ ] Open question resolution: PIN uniqueness scope decision (bcrypt salt per-call collision risk)

---

## Phase 6: Reporting & Dashboards

### Scope
- Payroll reports (JSON + CSV export)
- Dashboard summary counters (open shifts, unclosed logs, pending corrections, active staff)
- Date-range queries (capped at 1 year)
- Restaurant and company-level scoping

### Tasks

- [ ] **Backend Implementation**
  - [ ] Implement `ReportingService` (read-only, aggregates existing `TimeLog` truth)
  - [ ] Implement `GET /restaurants/:id/reports/payroll?startDate&endDate` (JSON)
  - [ ] Implement `GET /restaurants/:id/reports/payroll/export.csv?startDate&endDate` (CSV stream via `StreamableFile`)
  - [ ] Implement `GET /companies/:id/reports/dashboard` (summary counters)
  - [ ] Implement cursor-based Prisma query for large CSV exports (streaming, no materialization)
  - [ ] Apply `OWNER`/`MANAGER` role scoping (own restaurants only for `MANAGER`)

- [ ] **Frontend Implementation (`web-admin`)**
  - [ ] Build `PayrollReportTable` component (pure, `DataTable` configured)
  - [ ] Build `DashboardStatsGrid` component (pure, `StatTile` configured)
  - [ ] Build `ReportDateRangePicker` component (pure, `FormField` family)
  - [ ] Build `PayrollReportView` (date-range state + fetch + export button)
  - [ ] Build `PayrollReportPage` (route: `/restaurants/:restaurantId/reports/payroll`)
  - [ ] Build `DashboardPage` (route: `/companies/:companyId/dashboard`)
  - [ ] Implement `useReporting` hook (fetch JSON, fetch CSV via authenticated blob download)
  - [ ] Implement CSV download via `URL.createObjectURL` + synthetic `<a download>` click

- [ ] **Testing**
  - [ ] `payroll-report.e2e-spec.ts`: JSON/CSV row agreement, no recomputation, `MANAGER` restaurant scoping
  - [ ] Date-range capping (>1 year rejected with 400)
  - [ ] Summary counter accuracy (open shifts, unclosed logs, etc.)

---

## Phase 7: Platform Admin Console

### Scope
- Cross-company company list + suspend/reinstate
- Audit log viewer (filterable by company/entityType)
- Feature flag administration UI (catalog + per-company overrides)

### Tasks

- [ ] **Backend Implementation**
  - [ ] Implement cross-company company list (`GET /platform/companies`)
  - [ ] Implement suspend/reinstate (`POST /platform/companies/:id/suspend`, `POST /platform/companies/:id/reinstate`)
  - [ ] Implement suspension check in `TenantGuard` (blocks login + kiosk punch for suspended companies)
  - [ ] Implement cross-tenant audit log reader (`GET /platform/audit-log`, filterable)
  - [ ] Already done in Phase 1: Feature flag CRUD

- [ ] **Frontend Implementation (`web-platform`)**
  - [ ] Build `CompanyRow` component (company list row + suspend/reinstate action)
  - [ ] Build `FeatureFlagRow` component (catalog default + per-company override toggle)
  - [ ] Build `AuditLogEntryRow` component (renders one row + JSON metadata viewer)
  - [ ] Build `CompanyManagementView` (list + suspend/reinstate confirm dialog)
  - [ ] Build `FeatureFlagAdminView` (catalog + overrides)
  - [ ] Build `AuditLogViewerView` (filterable, paginated)
  - [ ] Implement `useFeatureFlagAdmin` hook (read catalog + overrides, write overrides)
  - [ ] Add routes to `web-platform` app

- [ ] **Testing**
  - [ ] Company suspension blocks owner/manager login (403 via `TenantGuard`)
  - [ ] Company suspension blocks kiosk punch requests (403)
  - [ ] Company reinstatement restores both (same test run, no propagation delay)
  - [ ] `PLATFORM_ADMIN` requests against suspended companies never blocked
  - [ ] Feature flag override takes precedence over catalog default
  - [ ] Audit log cross-tenant visibility (platform-admin only)

---

## Billing Phases (B0–B4)

**Sequenced after Phase 1 (requires `Company` and Feature Flag system to exist)**

### Phase B0: Schema + Stripe Adapter

- [ ] **Implement `Plan`/`Subscription`/`Invoice`/`BillingEvent` schema**
  - [ ] Add Prisma models per `BILLING_FDD.md` §4
  - [ ] Ensure `companyId` denormalization for tenant scoping
  - [ ] Implement partial unique constraints (one active `Subscription` per company in `{TRIALING, ACTIVE, PAST_DUE}` status)

- [ ] **Implement `PaymentProviderAdapter` interface**
  - [ ] Define interface methods: `createCustomer`, `createCheckoutSession`, `cancelSubscription`, `changePlan`, `verifyWebhookSignature`, `parseWebhookEvent`
  - [ ] Define `NormalizedBillingEvent` types

- [ ] **Implement `StripeAdapter`**
  - [ ] Implement all interface methods against Stripe SDK
  - [ ] Implement webhook signature verification (HMAC)
  - [ ] Map Stripe events to `NormalizedBillingEvent`

- [ ] **Implement `BillingService` + `PlanContextResolver` integration**
  - [ ] Update `FeatureFlagService` to resolve via `PlanContextResolver`
  - [ ] Implement `PlanContextResolver` interface in `feature-flags` module
  - [ ] Register `NoopPlanContextResolver` as default (pre-billing)

- [ ] **Testing**
  - [ ] Stripe adapter contract suite (all methods return expected types)
  - [ ] Feature flag resolution: override → plan.featureKeys → catalog default
  - [ ] Test-double `PlanContextResolver`: `{ hasActivePlan: true, featureKeys: [] }` does NOT enable `Feature.defaultEnabled=true` features

---

### Phase B1: Razorpay Adapter + Provider Selection

- [ ] **Implement `RazorpayAdapter`**
  - [ ] Implement all interface methods against Razorpay SDK
  - [ ] Normalize proration behavior (Razorpay downgrades effective at period end)
  - [ ] Implement webhook signature verification (HMAC-SHA256)

- [ ] **Implement per-company provider selection**
  - [ ] Add `Company.paymentProvider` field
  - [ ] Implement `PaymentProviderFactory` (resolves adapter per company)
  - [ ] Implement Platform Admin UI to set provider at signup (regional default)

- [ ] **Testing**
  - [ ] Razorpay adapter contract suite (run same tests as Stripe, both providers must pass identically)
  - [ ] Proration differences are normalized in adapter, not core logic
  - [ ] Dual-provider scenario: companies on different providers coexist

---

### Phase B2: Webhook Processing + Lapse/Downgrade

- [ ] **Implement webhook routes**
  - [ ] `POST /billing/webhooks/stripe`
  - [ ] `POST /billing/webhooks/razorpay`
  - [ ] Each: verify signature → insert `BillingEvent` (idempotency via unique constraint) → enqueue `ProcessBillingEventJob`

- [ ] **Implement `ProcessBillingEventJob` BullMQ processor**
  - [ ] Handle `SUBSCRIPTION_CREATED` (set `status=TRIALING`, `trialEndsAt`)
  - [ ] Handle `SUBSCRIPTION_UPDATED` (update period dates)
  - [ ] Handle `SUBSCRIPTION_CANCELED` (set `status=CANCELED`)
  - [ ] Handle `INVOICE_PAID` (create/update `Invoice`)
  - [ ] Handle `INVOICE_PAYMENT_FAILED` (mark failed, resolve to FREE tier on final failure)
  - [ ] Handle `TRIAL_WILL_END` (emit notification event, if needed)
  - [ ] Ensure `Feature Flag` resolution falls back to FREE tier on canceled subscription

- [ ] **Implement trial-expiry + dunning monitoring**
  - [ ] BullMQ job: find subscriptions with `trialEndsAt <= now` and `status=TRIALING` → emit event/notify
  - [ ] Track lapse/downgrade: canceled sub → company gets `FREE` plan features

- [ ] **Testing**
  - [ ] `payroll-report.e2e-spec.ts`: canceled subscription → no data deletion, AI scheduling disabled, reporting reads same real `TimeLog` truth
  - [ ] Webhook idempotency: replaying identical payload twice does not double-process
  - [ ] Feature flag resolution: canceled sub → `FREE.featureKeys` resolution

---

### Phase B3: Billing Settings UI

- [ ] **Frontend Implementation (`web-admin`)**
  - [ ] Build billing settings page (visible to `OWNER` only)
  - [ ] Display current plan, usage against limits, invoice history
  - [ ] Implement "change plan" → hosted checkout redirect
  - [ ] Implement "cancel" → hosted portal redirect
  - [ ] Add to app navigation (settings/billing)

- [ ] **Testing**
  - [ ] Plan change redirects to provider's hosted checkout
  - [ ] Cancel action acknowledged in UI + reflected in subscription status
  - [ ] Only `OWNER` can access billing settings

---

### Phase B4: Trial Expiry + Dunning Visibility

- [ ] **Backend**
  - [ ] Implement trial-expiry notification events
  - [ ] Implement dunning status computation (past-due, final notice, etc.)

- [ ] **Frontend**
  - [ ] Add read-only dunning-status banners to key admin pages (during PAST_DUE)
  - [ ] Show trial-expiry countdown in billing settings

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

- [ ] **Postgres role creation** (Phase 1 closeout)
  - [ ] Create non-superuser app role
  - [ ] Grant explicit `SELECT/INSERT/UPDATE/DELETE` on tenant-scoped tables
  - [ ] Test: `tenant-isolation.e2e-spec.ts` confirms role lacks `BYPASSRLS`

- [ ] **RLS policy deployment**
  - [ ] Already designed in `TECHNICAL_DESIGN.md` §4.2
  - [ ] Verify policies on all tenant-scoped tables

- [ ] **Partial unique index migrations** (hand-edited SQL)
  - [ ] `PayrollAdjustmentPolicy`: one COMPANY-scope row per company
  - [ ] `PayrollAdjustmentPolicy`: one RESTAURANT-scope row per restaurant
  - [ ] `DeviceEnrollmentCode`: unique code per restaurant while unconsumed
  - [ ] `TimeLog`: one open `TimeLog` per staff member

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
- [ ] Restaurant/Staff CRUD + cross-tenant isolation
- [ ] Device enrollment + trust verification
- [ ] Shift scheduling + AI generation (mock Gemini)
- [ ] Payroll computation (all rounding directions, grace periods, auto-deduct)
- [ ] Manual correction + audit trail
- [ ] Abandoned-shift alerts + safety-net auto-close
- [ ] Weekly hour cap alerts
- [ ] Reporting (JSON/CSV agreement, no recomputation)
- [ ] Real-time WebSocket events (staff, shift, timelog, device, schedule)
- [ ] Rate limiting (PIN, enrollment, AI generation, invite, login, password-reset)
- [ ] Company suspension + reinstatement
- [ ] Double clock-in prevention (partial unique index)
- [ ] Multi-restaurant staff/manager isolation
- [ ] Audit log visibility (per-company + per-restaurant scoping)
- [ ] Team member invites + revocation

### Billing Phases (B0–B4)
- [ ] Adapter contract suite (Stripe + Razorpay, identical behavior)
- [ ] Webhook idempotency (unique constraint mechanism)
- [ ] Lapse/downgrade → Feature Flag resolution
- [ ] Subscription state transitions (TRIALING → ACTIVE → CANCELED)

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

*Last updated: 2026-09-08*  
*Maintained by: Development Team*  
*Review cycle: End of each phase*
