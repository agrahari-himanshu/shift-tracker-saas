# Shift Tracker SaaS — Feature Design Document

Status: Draft v1 (pending review)
Scope: Core multi-tenant time-tracking platform. Billing/subscriptions is intentionally excluded — see [Out of Scope](#3-out-of-scope).

## 1. Purpose & Background

Staff Punch (the existing `shifttracker` app) is a single-tenant, Firebase-backed employee time-tracking product: clock-in/out, breaks, scheduling with weekly-hour caps, device-gated kiosk punching, and owner/manager/staff administration, split across two separately-hosted frontends (`app` kiosk, `owner` portal) because Firebase Hosting can't gate routes server-side.

This document designs its successor: **Shift Tracker SaaS**, a proper multi-tenant platform where a company can sign up, create multiple restaurants, and run the same day-to-day time-tracking operations Staff Punch already supports — now backed by a real application server (NestJS + Prisma + PostgreSQL + Redis) instead of Firebase, which removes constraints the legacy app had to design around (no server-side route gating, no server-minted device tokens, no real backend for AI scheduling).

**Deliberate product change from the legacy app:** the legacy app's `managerLogsTransform` (`_copy_v3`) behavior — which showed managers/owners a deterministically-generated copy of weekly hours for capped staff instead of the real clock data — is **not** part of this product. Every role sees the same real, unaltered time-log data computed once at clock-out. There is no divergent "manager-visible" total anywhere in this system. (A configurable, customer-visible payroll adjustment mechanism replaces the *legitimate* half of what that legacy behavior was trying to do — see §6.)

## 2. Terminology

| Legacy (Staff Punch) | This document |
|---|---|
| (implicit single tenant) | **Company** |
| Site | **Restaurant** |
| Owner (per-tenant) | **Company Owner** |
| Manager (via `siteManagers`) | **Restaurant Manager** |
| Super Admin (single-tenant God-mode) | **Platform Admin** (genuinely cross-company) |
| Staff | **Staff** (unchanged — PIN-based, no account) |

## 3. Out of Scope

- **Billing & subscriptions.** Designed separately in `BILLING_FDD.md` — a distinct sub-project in this monorepo, built against a payment-provider-agnostic interface (validated against Stripe and Razorpay) so the provider can be swapped/configured per company without touching the rest of the platform. This document only carries the seam it depends on: `Company.planStatus` as a field, and the Feature Flag system in §5 designed so subscription tiers can drive it (see `BILLING_FDD.md` §8 for the exact resolution-order extension).
- **Data migration from the legacy Firestore app.** This is a greenfield build — no import path from existing `sites`/`staff`/`shifts`/`timeLogs` Firestore collections.
- **Hidden, non-consensual alteration of a company's own labor records.** Considered and explicitly rejected during design (see §6 for the reasoning and what replaces it). Any mechanism that changes what's shown to a company must be visible to and configurable by that company, or it doesn't ship.
- **Jurisdiction-specific overtime/meal-break compliance rules** (e.g. California's daily >8hr overtime rule, state-specific meal-break timing requirements). `Staff.weeklyHourCap` (§4.2) and `PayrollAdjustmentPolicy` (§6) cover a flat weekly cap and uniform rounding/break rules only — not jurisdiction-specific law. Explicitly out of scope for v1, called out here (rather than left silent) precisely because this is a payroll-adjacent product with real legal-exposure surface; revisit before selling into jurisdictions with stricter daily/meal-break requirements. Same treatment BILLING_FDD.md gives tax-computation depth.
  *Revision note (2026-09-24): now in scope. Product has decided to build jurisdiction-specific overtime/meal-break rules — this is a real, intentional decision to bring a previously-deferred item into scope, not a guess made while implementing something else. This item explicitly depends on **Multiple breaks per shift** (below) landing first — jurisdiction meal-break timing rules need real per-break windows to evaluate against, not the single `breakStartAt`/`breakEndAt` pair. See §6's new "Jurisdiction Rules" content for the extended `PayrollAdjustmentPolicy` design.*
- **GDPR/CCPA data lifecycle** (export, right-to-erasure, retention limits for departed staff or canceled companies) beyond the existing `isDeleted` soft-delete flag (§8.2). Staff and User PII is stored with no export/erasure/retention mechanism designed here. Explicitly out of scope for v1; revisit before EU/CA go-to-market, not silently.
  *Revision note (2026-09-24): now in scope. Product has decided to build the data lifecycle mechanism — a per-subject data export endpoint, a hard-delete/anonymization right-to-erasure path distinct from `isDeleted`, and a retention housekeeping job — ahead of the originally-stated "before EU/CA go-to-market" trigger, as a deliberate decision rather than that trigger having fired. See §8.2's updated content.*
- **MFA for Owner/Manager/Platform Admin accounts.** §7.1 is single-factor password auth. Given these accounts control PII and payroll data for potentially many employees, this is flagged as a deliberate v2 decision, not an oversight.
  *Revision note (2026-09-24): now in scope, brought forward from v2 into current scope by product decision — the PII/payroll exposure reasoning that justified deferring it is exactly the reasoning that now justifies building it. See §7.1's updated content for TOTP-based MFA design.*
- **Payroll period locking.** A manual `TimeLog` correction (§6; `TDD/TECHNICAL_DESIGN.md` §8.3) remains possible at any time, including after a payroll period has already been reported via CSV export (Phase 6). There is no "closed period" concept — no locking, no reopening workflow, no re-export/reconciliation flag when a correction lands after export. That's real scope (a payroll-period entity with its own lifecycle), not a one-line addition to the correction endpoint; explicitly deferred rather than half-built. Revisit if reconciliation-after-export becomes an actual customer pain point.
  *Revision note (2026-09-24): now in scope, by product decision, ahead of the stated "actual customer pain point" trigger having been observed. A `PayrollPeriod` entity (OPEN/LOCKED) is added; see `TDD/TECHNICAL_DESIGN.md` §8.3/§8.4 for the correction-gating design and the explicit reopen workflow.*
- **Multiple breaks per shift.** `TimeLog` (§4.2) models exactly one break window (`breakStartAt`/`breakEndAt`) per clock-in/clock-out cycle. A staff member taking two breaks in one shift (e.g. a short break plus a lunch) has no way to record both against a single `TimeLog` — they'd need to clock out and back in between breaks, producing two `TimeLog` rows for what was really one shift. Flagged in review as a real v1 limitation, called out here rather than left silent, precisely because it's a payroll-adjacent gap: native multi-break tracking is a `TimeLog` schema change (a child `Break` entity), not a one-line addition. Revisit if customers need it.
  *Revision note (2026-09-24): now in scope, by product decision, ahead of the stated "if customers need it" trigger having fired. `TimeLog` gains a child `Break` entity (with a backfill migration for existing `breakStartAt`/`breakEndAt` data) — see §4.2's updated `TimeLog` entry and `TDD/TECHNICAL_DESIGN.md`'s `TimeLog`/`Break` schema section. This is also the dependency the jurisdiction-rules item (above) needs before it can land.*
- Anything not already a feature of the legacy app (e.g. no new HR/payroll-export-to-third-party integrations beyond what CSV export already does).

## 4. Domain Model

### 4.1 Hierarchy

```
Platform
 └── Company (tenant boundary)
      └── Restaurant
           ├── Staff (PIN-based, no login)
           ├── Shift
           ├── TimeLog
           ├── Device
           └── DeviceEnrollmentCode
```

### 4.2 Entities

- **User** — real account (email, password hash, `emailVerifiedAt`). Every human who isn't Staff. Base identity for Company Owners, Restaurant Managers, and Platform Admins.
- **PlatformAdmin** — boolean flag (or thin join table) on `User`. Cross-company access: manage/suspend any company, view audit logs platform-wide, and administer the Feature Flag system (§5). Successor to the legacy `SuperAdminDatabaseView`/`useSuperAdminLock`, but genuinely platform-wide instead of implicitly single-tenant.
- **Company** — `id, name, slug, status (ACTIVE | SUSPENDED), planStatus (billing seam, unused here), ownerUserId, createdAt, updatedAt, isDeleted`. Created via self-serve signup; the signing-up user becomes its `OWNER`. `status` is a reversible Platform-Admin action (suspend/reinstate — §7.1) distinct from `isDeleted`, which is a terminal soft-delete with no reinstate path; flagged in review because an earlier draft's suspend action had no field to persist it against.
- **CompanyMembership** — `(userId, companyId, role: OWNER)`. A company can have more than one `OWNER`-role member (e.g. two founders), but role set stays fixed at `OWNER` for v1 — no company-defined custom roles (see [RBAC](#74-rbac-simple-guards-isolated-seam) trade-off below).
- **Restaurant** — `id, companyId, name, address, timezone, deviceAuthRequired, createdAt, updatedAt, isDeleted`. Direct successor to `Site` (`SiteDto`), renamed.
- **RestaurantManager** — `(userId, restaurantId)` many-to-many. Direct successor to `siteManagers`/`SiteManagerDto`.
- **Staff** — `id, restaurantId, companyId (denormalized), name, pinHash, weeklyHourCap, employmentDetails, createdAt, updatedAt, isDeleted`. Not a `User` — no email/password, matches legacy `StaffDto`. `weeklyHourCap`, when set, does **not** block a clock-in or alter recorded time — consistent with §1's "one real value, never hidden" principle, real work is always recorded. Instead it drives a manager-facing alert once a staff member's paid minutes for the current restaurant-local week reach the cap (exact algorithm and week-boundary definition in `TDD/TECHNICAL_DESIGN.md` §8.5) and is passed to AI schedule generation (§8.5 below) as a soft constraint. Flagged in review: the field existed with no defined enforcement behavior anywhere in this document.
- **Shift** — `id, restaurantId, companyId, staffId, startTime, endTime, source (MANUAL | AI_GENERATED), createdAt, updatedAt, isDeleted`. Successor to `ShiftDto`.
- **TimeLog** — `id, restaurantId, companyId, staffId, clockInAt, clockOutAt, breakMinutes, paidMinutes, adjustmentPolicySnapshot (JSON, nullable), deviceId, createdAt, updatedAt, isDeleted`. `clockInAt`/`clockOutAt` are the raw, never-altered source of truth; `breakMinutes`/`paidMinutes` are computed once at clock-out per the active `PayrollAdjustmentPolicy` (§6) and stored alongside a snapshot of the rule that produced them — one real value per record, visible identically to staff, manager, and owner. Successor to `TimeLogDto`.
  *Revision note (2026-09-24): "Multiple breaks per shift," previously listed in §3 as out of scope, is now in scope by product decision. `breakStartAt`/`breakEndAt` are removed from `TimeLog` itself and replaced by a child **`Break`** entity (`id, timeLogId, breakStartAt, breakEndAt, createdAt, updatedAt`) — a `TimeLog` now has zero or more `Break` rows instead of exactly one break window. `breakMinutes` on `TimeLog` remains the single computed total (§6), now summed across all child `Break` rows rather than derived from one pair — the "one real value per record" principle is unchanged, only the shape of the raw source data underneath it. See `TDD/TECHNICAL_DESIGN.md`'s schema section for the `Break` model and the backfill migration from the old pair.*
- **Device** — `id, restaurantId, companyId, secretHash, currentTokenId, lastSeenAt, createdAt, updatedAt, isDeleted`. Successor to `KioskDeviceDto`.
- **DeviceEnrollmentCode** — `id, restaurantId, companyId, code, expiresAt, consumedAt, createdAt`. Successor to `DeviceEnrollmentCodeDto`; same 10-minute single-use semantics.
- **AuditLog** — `id, companyId (nullable for platform-level actions), actorUserId, action, entityType, entityId, metadata, createdAt`. Successor to `_system/audit_log`.
- **Feature** / **CompanyFeatureFlag** — see §5.
- **PayrollAdjustmentPolicy** — see §6.

### 4.3 Multi-Tenancy: Shared Schema, `companyId` Scoping

One Postgres schema for all tenants. Every tenant-owned table carries **both** `restaurantId` and a denormalized `companyId` — the denormalization means tenant scoping is a single indexed-column filter, not a join, which matters because it's applied on every request.

Two enforcement layers, not one:
1. **Primary — Prisma middleware.** A `TenantGuard` (Nest) resolves `companyId` from the JWT + route params before the handler runs and stores it in request-scoped context; a Prisma middleware injects `WHERE companyId = :companyId` on every query against a tenant-owned model. This is the layer that actually decides what data a request can see.
2. **Defense-in-depth — Postgres Row-Level Security.** RLS policies on every tenant table, keyed off a `SET LOCAL app.current_company_id` set per-transaction. This catches the case where a future query bypasses the Prisma middleware (raw SQL, a new repository method that forgets the filter) — it is not the primary mechanism because RLS alone has no way to know *which* `companyId` applies to a given request.

Testing: a dedicated `tenant-isolation.e2e-spec.ts` suite (successor to `tests/firestore.rules.test.ts`) asserts Company A can never read/write Company B's data through any exposed endpoint.

## 5. Feature Flags & Entitlements

Every optional capability in this platform (AI scheduling, device auth, future custom roles, etc.) is gated by a **platform-controlled, backend-only entitlement system** — there is no self-service UI for a Company Owner to enable/disable a feature for their own company. This is deliberate, general-purpose infrastructure (not a one-off flag for a single behavior), and it's the intended seam for subscription-tier gating once the Billing FDD lands.

**Entities:**
- **Feature** — platform-defined catalog: `key` (e.g. `AI_SCHEDULING`, `DEVICE_AUTH_TOKENS`, `PAYROLL_ADJUSTMENTS`), `description`, `defaultEnabled`.
- **CompanyFeatureFlag** — `(companyId, featureKey, enabled, updatedByUserId, updatedAt)`. Overrides the catalog default for a specific company. Written only via Platform-Admin-restricted endpoints, exposed only in `apps/web-platform` (§9.1) — never rendered or mutable from `apps/web-admin`.

**Enforcement:** a `FeatureFlagService` resolves a company's effective flags (catalog default + override), cached in Redis (§8.3) and invalidated on write. An `@RequiresFeature('KEY')` decorator + guard checks this before a gated endpoint runs — no controller may re-implement its own ad hoc "is this company allowed to..." check; everything goes through this one service, so a future switch to subscription-driven flags touches one place.

**Contrast with §6, stated explicitly because it was the crux of an earlier design discussion:** feature flags gate *capability* (can this company use AI scheduling at all) and are intentionally platform-controlled and invisible to the customer, matching how every SaaS vendor manages plan-gated features. They never gate or alter the *content* of a company's own recorded data. §6 is the opposite: customer-controlled and fully visible, because it changes what a number means for that company's own payroll.

## 6. Payroll Adjustment Rules

**Why this section exists, and what it deliberately does not do:** an earlier version of this design considered a mechanism to hide reduced hour totals from managers/owners for staff who exceeded a weekly cap, controlled only by the platform and invisible to the company. That was rejected — showing a business's own manager fewer hours than an employee actually worked, via a toggle that business can't see or control, is a wage-and-hour compliance risk regardless of who holds the toggle, and it defeats the company's own ability to see its real labor costs and compliance exposure. What ships instead is the legitimate need underneath it: **configurable, transparent payroll calculation rules**, fully visible to and controlled by the company itself.

**Entity — `PayrollAdjustmentPolicy`:** `(id, scope: COMPANY | RESTAURANT, companyId, restaurantId (nullable), roundingIncrementMinutes, roundingDirection, gracePeriodMinutes, autoDeductBreakMinutes, autoDeductBreakThresholdMinutes, createdAt, updatedAt)`.

- **Company-level policy is the default; a Restaurant-level policy, if present, overrides it entirely** (not merged field-by-field) — lookup order is Restaurant → Company → platform default of "no adjustment." This matches how a franchise-style company might want one restaurant on a different rounding rule without redefining everything.
- **Configured by the Company Owner** (and delegated to Restaurant Managers for their own restaurant's override) via a settings screen in `apps/web-admin` — visible, editable, disclosed. This is the opposite access model from §5's feature flags, on purpose.
- **Applied once, uniformly, at clock-out**, to every staff member the policy scope covers — never targeted at specific individuals based on how many hours they've worked. `TimeLogService` computes `paidMinutes`/`breakMinutes` from the raw `clockInAt`/`clockOutAt` per the active policy and stores an `adjustmentPolicySnapshot` on the `TimeLog` row itself, so the exact rule that produced a given value stays traceable even if the policy changes later.
- **One computed value, shown identically to staff, manager, and owner.** No role sees a different number for the same `TimeLog`.

*Revision note (2026-09-24): Jurisdiction-specific overtime/meal-break rules, previously listed in §3 as out of scope, are now in scope by product decision (contingent on the multiple-breaks-per-shift change above landing first, since meal-break timing rules need real per-break windows). `PayrollAdjustmentPolicy` gains jurisdiction rules — a daily-overtime threshold and meal-break timing requirement — layered as an **ordered, composable step after** the existing rounding/grace-period/auto-deduct steps in §8.1's computation, not a replacement of them: the flat weekly cap and uniform rounding remain the baseline for companies with no jurisdiction rule configured, and a jurisdiction rule is additive on top, same "visible and configurable by the company" access model this whole section already establishes (as opposed to §5's platform-controlled model). See `TDD/TECHNICAL_DESIGN.md` §8.1/§8.2 for the extended calculator and resolution order.*

## 7. Authentication & Authorization

### 7.1 Human Accounts (Company Owner, Restaurant Manager, Platform Admin)

JWT access token (short-lived) + rotating refresh token (httpOnly cookie), via NestJS + Passport. Email/password signup with verification email, standard forgot/reset-password flow.

**Self-serve signup:** anyone can sign up → creates a `Company` + `CompanyMembership(role=OWNER)` in one transaction. A Platform Admin can suspend — and later reinstate — any company after the fact (§4.2): suspension sets `Company.status = SUSPENDED`, blocking login for that company's Owners/Managers and blocking its kiosks from punching, without touching any data. It's fully reversible (`status = ACTIVE`), unlike Company deletion (`isDeleted`).

*Revision note (2026-09-24): MFA for Owner/Manager/Platform Admin accounts, previously listed in §3 as out of scope for v1, is now in scope by product decision — the PII/payroll exposure these accounts control is exactly the reasoning that justified deferring it, and now justifies building it. TOTP-based MFA is added: a new `UserMfa` model (`userId, secretEncrypted, enabledAt, recoveryCodesHashed[]`), enroll/verify/disable endpoints on `auth`, and recovery codes for lost-device recovery. Enrollment and disable are both audited (§8.2/`AuditLog`) — access-symmetry (§7.4's principle) applies here too: a company must not be able to enable MFA for its own accounts with no path to disable it, and disable requires re-authentication (password + a valid TOTP or recovery code), not a bare toggle. See `TDD/TECHNICAL_DESIGN.md` §6 for the endpoint/session design.*

### 7.2 Staff (Kiosk)

Unchanged in spirit from the legacy app: PIN entered at a kiosk, checked against `Staff.pinHash` scoped to that kiosk's `restaurantId`. No `User` account, no JWT for staff themselves — the *kiosk device* carries the credential (below), not the staff member.

### 7.3 Device / Kiosk Trust Model

This is the one place the SaaS rebuild closes a known legacy gap. The legacy app's `SEAM:` comment on `KioskDeviceDto` explains it stayed client-enforced-only because server-minted tokens needed a Firebase Blaze billing upgrade the project deliberately hadn't taken. That constraint doesn't exist here.

**Flow:**
1. A Restaurant Manager/Company Owner generates a 10-minute, single-use 6-digit enrollment code (unchanged from legacy) from the admin app's Devices screen.
2. The kiosk redeems the code (`POST /devices/redeem`, the one unauthenticated write this system allows on `Device`), which creates the `Device` row **and** has NestJS mint a signed, long-lived JWT (`deviceId`, `restaurantId` claims) — the actual credential.
3. The kiosk stores that device token in its own `localStorage` (never leaves that browser) and sends it as a bearer token on every punch request.
4. Every punch endpoint verifies the device token's signature **and** that its `deviceId` matches a non-revoked `Device` row server-side, before writing a `TimeLog`.

This still doesn't provide hardware attestation or network/geofence enforcement (no different from the legacy app in that respect) — but it does mean a device credential is a real, revocable, server-verified token instead of a client-computed hash nothing ever checks server-side. `Restaurant.deviceAuthRequired` remains a per-restaurant opt-in flag, same rollout story as legacy: absent/false is a no-op. Whether a company can turn this on at all is itself feature-flag gated per §5 (`DEVICE_AUTH_TOKENS`).

### 7.4 RBAC: Simple Guards, Isolated Seam

Fixed role set for v1: `PLATFORM_ADMIN`, `OWNER`, `MANAGER`. Enforced via Nest guards + `@Roles(...)` decorators, but every guard delegates the actual decision to a single injectable `AuthorizationService` rather than inlining role-comparison logic per-guard. If "let a Company Owner define custom roles/permissions" becomes a real requirement later, that's a CASL-based rewrite of `AuthorizationService` alone — the guards, decorators, and call sites don't change.

**Access is symmetric — grant and revoke, not just grant.** A Company Owner can invite a co-owner or a Restaurant Manager (`TDD/TECHNICAL_DESIGN.md` §6.4) and must be equally able to revoke that `CompanyMembership`/`RestaurantManager` access directly, without deleting the underlying `User` (§6.5). Flagged in review: a design that lets you grant access to a company/restaurant but never take it away is a real offboarding gap — the day-one case of "a manager leaves the business" — not a v2 nice-to-have.

## 8. Backend Architecture

### 8.1 Modules (NestJS)

One module per bounded context, controller → service → repository (Prisma) layering in each:

`auth`, `platform-admin`, `companies`, `restaurants`, `staff`, `shifts`, `schedules-ai`, `timelogs`, `devices`, `realtime`, `notifications`, `audit-log`, `feature-flags`, `payroll-policies`.

Cross-tenant queries are only ever written inside `platform-admin` — every other module's repositories go through the tenant-scoped Prisma client described in §4.3.

### 8.2 Data Layer

Prisma + PostgreSQL, one schema, models as in §4.2. Validation follows the same `class-validator`-on-DTO pattern the legacy app already established (`BaseDto`-style shared `id/createdAt/updatedAt/isDeleted` + `stampForWrite`/`defaultAuditFields` helpers), ported as Prisma-aware DTOs. Soft delete (`isDeleted`) is modeled from day one and actually enabled this time — the legacy app's "wired but inert" state was itself a known gap.

*Revision note (2026-09-24): GDPR/CCPA data lifecycle, previously listed in §3 as out of scope beyond `isDeleted`, is now in scope by product decision, ahead of the originally-stated "before EU/CA go-to-market" trigger. Two additions beyond soft-delete: (1) a per-subject data export endpoint (User or Staff, scoped to the requesting company/self) that serializes the subject's own records into a downloadable bundle; (2) a hard-delete/anonymization right-to-erasure path, distinct from and stronger than `isDeleted` — `isDeleted` remains a reversible, in-place soft delete for normal product use, while erasure is a one-way action that irreversibly scrubs PII while retaining non-PII payroll aggregates needed for a company's own compliance/reporting obligations. A BullMQ retention housekeeping job (alongside §8.3's other repeatable jobs) enforces configured retention limits for departed staff and canceled companies. See `TDD/TECHNICAL_DESIGN.md` for the endpoint/job design.*

### 8.3 Redis — Four Distinct Uses

Redis is not just a pub/sub bus here; it backs four separate concerns, each with a different failure mode to design for:

1. **Socket.io Redis adapter** — fans out real-time events across horizontally-scaled Nest instances (see §8.4).
2. **BullMQ job queue** — async work: verification emails, AI schedule generation (§8.5). A queue failure should degrade to "the job is delayed," never "the request fails."
3. **Rate limiting** — PIN attempts, enrollment-code redemption attempts (`nestjs-throttler` with a Redis store), successor to the legacy `rateLimitService`.
4. **Caching** — refresh-token revocation checks, `FeatureFlagService` results (§5), and read-heavy, rarely-changing data (restaurant settings, payroll policies), invalidated on write.

### 8.4 Real-Time

A `WebSocketGateway` per module that legacy relied on Firestore `onSnapshot` for (`restaurants`, `staff`, `timelogs`) publishes on every write; clients join a room scoped to their `restaurantId`. This is the direct replacement for `StaffContext`/`ShiftContext`/`TimeLogContext`'s live-subscription behavior — a manager's dashboard and a kiosk's staff list both update live, same UX as today, now via WebSocket + Redis pub/sub instead of Firestore.

### 8.5 AI Schedule Generation

The legacy app's `/api/generate-ai-schedule` never worked on static Hosting — a documented, accepted gap. Here, `schedules-ai` wraps the Gemini call entirely server-side: request enqueued via BullMQ (Gemini calls are slow enough that holding an HTTP connection open is the wrong shape), result persisted as a batch of `Shift` rows with `source=AI_GENERATED`, and the client is notified via the same real-time gateway when the job completes. A manager reviews/edits the generated batch before it's treated as published — generation never auto-publishes. Gated behind the `AI_SCHEDULING` feature flag (§5).

## 9. Frontend Architecture

### 9.1 Three Apps

Kept separate (not a single role-routed SPA) because the kiosk is a public, unauthenticated tablet surface — it should never ship admin code, regardless of how well server-side authz is enforced:

- **`apps/web-kiosk`** — unauthenticated punch UI, device-token-gated, one restaurant per kiosk. Successor to `KioskClockView`.
- **`apps/web-admin`** — Company Owner + Restaurant Manager portal, role-gated server-side (not by separate Hosting site anymore). Successor to the legacy `admin`/`OwnerPortal` component tree (`StaffManager`, `ScheduleManager`, `TimeLogsEditor`, `DeviceManager`, `OverviewDashboard`), now scoped per Company → Restaurant instead of a single implicit tenant. This is where the §6 payroll-policy settings screen lives; the §5 feature-flag catalog is never rendered here.
- **`apps/web-platform`** — Platform Admin console: cross-company management, audit-log viewer, and the §5 feature-flag administration UI. Successor to `SuperAdminDatabaseView`, genuinely platform-wide now.

All three consume a typed API client (`packages/api-client`) generated from the NestJS OpenAPI spec, plus a thin WebSocket client wrapper for §8.4's real-time events.

### 9.2 State Management — constate Pattern, Unchanged

The legacy app's context layer discipline carries over exactly, because it's a good pattern independent of backend choice:

- **Raw domain contexts** (`AuthContext`, `CompanyContext`, `RestaurantContext`, `StaffContext`, `ShiftContext`, `TimeLogContext`, `DeviceContext`) own state only, built with `constate`.
- **Composed hooks** (`useCompanyManagement`, `useRestaurantManagement`, `useStaffManagement`, `useShiftManagement`, `useTimeTracking`) own cross-domain logic, matching today's `useStaffManagement`/`useShiftManagement`/`useTimeTracking`.
- **Flat, not nested, except one real dependency**: `RestaurantContext` is the one context that reads `useAuthContext()` directly (its data is auth-scoped, same reason `SiteProvider` does today) — every other domain context stays an order-independent sibling.

### 9.3 Design System

The Marine Design System (`design-system/marine-design-system.md` + `.html`, currently sitting in this repo) is the source of visual tokens for `packages/ui` — colors, typography, spacing get mapped into an MUI `theme.palette`/`theme.typography`, the same way the legacy app's `src/theme/index.ts` centralizes theme. **Component-authoring conventions carry over from the legacy app unchanged** (that part isn't a visual decision): `styled(Box)`/`styled(Typography)`/`styled(Stack)` over raw HTML tags, `$`-prefixed transient props, and the per-component file set (`Component.tsx` + `.styles.ts` + `.test.tsx` + `.stories.tsx` + `index.ts`).

## 10. Repository Layout

Turborepo + pnpm workspaces:

```
shift-tracker-saas/
├── apps/
│   ├── api/                # NestJS backend
│   ├── web-kiosk/          # React — kiosk punch UI
│   ├── web-admin/          # React — company/restaurant admin
│   └── web-platform/       # React — platform admin console
├── packages/
│   ├── ui/                 # MUI theme (Marine Design System tokens) + shared components
│   ├── types/               # Shared DTOs/types between api and web apps
│   ├── api-client/          # Typed HTTP client (OpenAPI-generated) + WS client
│   └── config/               # Shared eslint/tsconfig
├── prisma/                  # schema.prisma, migrations
├── docker-compose.yml        # postgres + redis + adminer, local dev
├── turbo.json
└── pnpm-workspace.yaml
```

## 11. Testing Strategy

- **Backend:** Jest unit tests per service; Jest e2e tests against a real (dockerized/testcontainers) Postgres + Redis. Dedicated `tenant-isolation.e2e-spec.ts` as described in §4.3 — the direct successor to `tests/firestore.rules.test.ts`. A dedicated `feature-flags.e2e-spec.ts` asserts a `@RequiresFeature`-gated endpoint is unreachable for a company without that flag, and that no self-serve endpoint can ever write a `CompanyFeatureFlag`.
- **Frontend (all three apps):** Vitest + React Testing Library per component, matching the legacy app's per-component `.test.tsx` convention; Storybook retained as both documentation and a visual-regression check.
- **CI:** every PR runs lint/type-check + unit + e2e for changed apps (Turborepo's affected-graph, not a full rebuild every time).

## 12. Conventions Carried Forward

- **Banned terminology.** The legacy app bans `tamper`, `fabricate`, `manipulate`, `spoof`, `forge`, `falsify`, `doctor`, `rig`, `deceive`, `fake`, `counterfeit` (and inflections) anywhere in the codebase. This carries forward unchanged — it reinforces the same "one real value per record, no divergent view" principle behind dropping `managerLogsTransform` (§1) and rejecting the hidden-adjustment design (§6).
- **No hook/component imports Firebase or a repository directly** — only the context/composed-hook layer or `*Service` methods may reach the data layer. Direct successor to the legacy app's service/repository/DTO layering rule; verify with the equivalent of `grep -rn "PrismaClient" apps/web-*/src` expecting no output.
- **No ad hoc entitlement checks.** A controller may never inline "is this company allowed to..." logic against `Company`/`CompanyFeatureFlag` directly — always through `FeatureFlagService`/`@RequiresFeature` (§5), so there's exactly one place that logic lives.
- **`SEAM:` comments** mark anything still client-enforced-only or otherwise a known, documented limitation rather than a security guarantee (there's meaningfully less of this now than in the legacy app, since device auth in particular moves server-side — §7.3).

## 13. Phased Roadmap

Each phase becomes its own implementation plan (via the writing-plans process) when work on it starts — this document stays the architectural reference, not a task list.

| Phase | Scope |
|---|---|
| 0 | Monorepo scaffold (Turborepo/pnpm), Prisma schema, Docker Compose (Postgres+Redis), CI skeleton |
| 1 | Auth: signup, `Company`/`CompanyMembership`, JWT access+refresh, email verification, Platform Admin bootstrap, Feature Flag system (§5) |
| 2 | Restaurant + Staff management (CRUD, `RestaurantManager` assignment, PIN-based Staff) |
| 3 | Device enrollment + server-issued device tokens (§7.3) |
| 4 | Shift scheduling: weekly-hour-cap logic, AI-generated schedules (§8.5) |
| 5 | Time tracking: clock-in/out, breaks, Payroll Adjustment Rules (§6), real-time gateway (§8.4) |
| 6 | Reporting & dashboards (payroll views, CSV export) — all reading the single real `TimeLog` truth per §1 |
| 7 | Platform Admin console: cross-company management, audit-log viewer, feature-flag administration |
| — | **Billing & subscriptions** — separate FDD, provider-agnostic adapter, not sequenced against the phases above |

## 14. Companion Documents

Both items previously listed here as open have their own documents now:

- **`BILLING_FDD.md`** — Billing & Subscriptions: provider-agnostic `PaymentProviderAdapter` interface (validated against Stripe and Razorpay), flat-tier `Plan` model, and the lapse/downgrade behavior that extends this document's §5 Feature Flag resolution order (`CompanyFeatureFlag` override → active `Plan.featureKeys` → catalog default).
- **`INFRASTRUCTURE_FDD.md`** — Infrastructure & Deployment: AWS (ECS Fargate for `apps/api`, S3+CloudFront for the static `apps/web-*` builds), RDS/ElastiCache, per-environment VPC isolation, CI/CD.
