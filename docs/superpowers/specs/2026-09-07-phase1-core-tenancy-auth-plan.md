# Phase 1 — Core Tenancy & Auth: Implementation Plan

Status: Approved for implementation
Source: `docs/FEATURE_DESIGN.md` §13 Phase 1, elaborated by `docs/TDD/TECHNICAL_DESIGN.md` §4, §6, §7,
§13, §15 and `docs/TDD/FRONTEND_TECHNICAL_DESIGN.md` §4, §5, §12.

## 1. Scope

FDD §13 Phase 1: *"Auth: signup, Company/CompanyMembership, JWT access+refresh, email verification,
Platform Admin bootstrap, Feature Flag system (§5)."*

**Deliberate narrowing (called out here, not silently decided):** TDD §6.4's invite flow covers both
`CompanyMembership(OWNER)` (co-owner) and `RestaurantManager` (manager) grants via one `Invite` model.
The manager path needs `Restaurant` to exist, which is FDD Phase 2. This plan implements **OWNER-only**
invite/accept/revoke now — no restaurant picker, no `MANAGER` role exercised. The `Invite.role` enum and
`restaurantId` field are still ported as-is from TDD §3 (schema already exists from Phase 0), but the
`MANAGER` branch of `POST /companies/:id/invites` and the frontend's restaurant-picker field are deferred
to the Phase 2 plan, when `Team Management` (Frontend TDD §12) can be built as one complete feature
against a real `Restaurant` model instead of half against one that doesn't exist yet.

**Out of scope for this plan** (deferred to later phases per FDD §13): Restaurant/Staff CRUD (Phase 2),
device enrollment (Phase 3), shifts/AI scheduling (Phase 4), time tracking (Phase 5), reporting (Phase 6),
platform-wide audit-log viewer beyond what's needed to prove company-scoped audit works (Phase 7 covers the
full console), billing (Phase B0).

## 2. Backend user stories

### 2.1 Signup & session

**US-1.1 — Self-serve signup**
As a prospective customer, I can sign up with an email/password and get a new Company where I'm the Owner.
- `POST /auth/signup` — body `{ email, password, companyName }`.
- Creates `User` + `Company(slug generated from companyName)` + `CompanyMembership(role=OWNER)` in one Prisma
  transaction (TDD §5).
- Password hashed bcrypt cost 12 (TDD §6).
- Emits `CompanyCreatedEvent` post-commit (no listener yet pre-billing — TDD §7.4) — harmless no-op.
- Triggers `NotificationsService.send('email-verification', ...)` (async, does not block the response).
- Returns access JWT (15min) + sets refresh-token httpOnly cookie (30-day).
- Acceptance: duplicate email → 409; response never includes `passwordHash`.

**US-1.2 — Login**
As a Company Owner, I can log in with email/password and get an access token + refresh cookie.
- `POST /auth/login` — rate-limited per-account (`throttle:login`, TDD §6).
- Rejects unverified... no — TDD does not gate login on `emailVerifiedAt`; login succeeds regardless, only
  gated features (if any exist later) would check it. Confirm: FDD/TDD don't state login requires
  verification, so don't add that check speculatively.
- Acceptance: wrong password → 401 (generic message, no "user not found" disclosure); suspended company's
  Owner/Manager → 403 (`CompanySuspendedException`, via `TenantGuard`, TDD §4.1).

**US-1.3 — Refresh rotation**
As a logged-in user, my session silently renews without re-entering credentials, and a stolen refresh
token can't be replayed.
- `POST /auth/refresh` — reads refresh cookie, validates hash against `RefreshToken.tokenHash`, issues new
  access+refresh, revokes old token (rotation-on-use).
- Reuse of an already-revoked token revokes the entire token family for that user and forces re-login
  (TDD §6 session-hijack containment).
- Acceptance: replaying a revoked refresh token → 401 and all that user's other refresh tokens become
  invalid too.

**US-1.4 — Email verification**
As a new signup, I receive a verification email and clicking the link marks my account verified.
- `POST /auth/verify-email` — body `{ token }`, sets `emailVerifiedAt`.
- Acceptance: expired/consumed token → 400; re-verifying an already-verified account is a no-op, not an
  error.

**US-1.5 — Forgot/reset password**
As a user who forgot their password, I can request a reset link and set a new password.
- `POST /auth/forgot-password` — rate-limited per-account (`throttle:password-reset`); always returns 200
  regardless of whether the email exists (no account-enumeration via response shape).
- `POST /auth/reset-password` — body `{ token, newPassword }`; consumes token, rehashes, revokes all
  existing refresh tokens for that user (a password reset should kill existing sessions).

### 2.2 Company & membership management

**US-2.1 — View/update own company**
As a Company Owner, I can view and update my company's name.
- `GET /companies/:id`, `PATCH /companies/:id` (`OWNER` only, tenant-scoped via `TenantGuard`).
- Acceptance: another company's Owner requesting `:id` → 404, not 403 (TDD §4.1's fail-closed rule).

**US-2.2 — Invite a co-owner**
As a Company Owner, I can invite another person to become a co-owner of my company.
- `POST /companies/:id/invites` — body `{ invitedEmail, role: 'OWNER' }` only in this phase (a `MANAGER`
  value with no `restaurantId` support yet is rejected with a clear 400, not silently accepted).
- Rate-limited (`throttle:invite:<companyId>`, TDD §6.4).
- Creates `Invite` row, `tokenHash` stored (raw token only in the emailed link), `expiresAt = +7 days`.
- `NotificationsService.send('invite', ...)`.
- Acceptance: only `OWNER` role can call this; audit-logged (`AuditLogInterceptor`).

**US-2.3 — Accept an invite**
As an invited co-owner, I can click the emailed link and gain access — creating my account if I don't have
one yet, or attaching to my existing one.
- `POST /invites/:token/accept` — no auth required (token is the credential).
- No existing `User` for `invitedEmail`: body also carries `password`; creates `User`
  (`emailVerifiedAt` set immediately — TDD §6.4 reasoning) + `CompanyMembership(OWNER)` in one transaction.
- Existing `User`: attaches `CompanyMembership(OWNER)` only, no password needed.
- Sets `Invite.consumedAt`; replay on same token → 400 (already consumed).
- Audit-logged (`CompanyMembership` creation via this flow).
- Acceptance: expired invite → 400; consumed invite → 400.

**US-2.4 — Revoke a co-owner**
As a Company Owner, I can remove another Owner's access to my company, but not orphan the company.
- `DELETE /companies/:id/members/:membershipId` (`OWNER`).
- Blocks removing the last remaining `OWNER` membership (`count(CompanyMembership WHERE companyId) > 1`
  check → `LastOwnerCannotBeRemovedException`, 409).
- Does not delete the underlying `User`.
- Audit-logged.

**US-2.5 — Company-scoped audit log**
As a Company Owner, I can see a log of who did what in my company.
- `GET /companies/:id/audit-log` — `OWNER` sees all company-scoped entries; paginated.
- Manager-scoping (restaurant-filtered) is Phase 2+ (no restaurants/managers exist yet in this phase) —
  this endpoint only needs the `OWNER` branch built now; stub the `MANAGER` branch's restaurant filter as a
  TODO comment tied to the Phase 2 plan, not a silent omission.

### 2.3 Platform Admin bootstrap

**US-3.1 — Bootstrap the first Platform Admin**
As the team standing up a new environment, I need a way to create the first Platform Admin account without
a chicken-and-egg UI dependency.
- A seed script / CLI command (`pnpm --filter api seed:platform-admin --email=... --password=...`) sets
  `User.isPlatformAdmin = true`. Not an HTTP endpoint (no self-serve path to platform-admin, ever).
- Acceptance: idempotent — running twice against the same email updates, doesn't duplicate.

**US-3.2 — Platform Admin lists companies**
As a Platform Admin, I can see all companies across the platform.
- `GET /platform/companies` (`PLATFORM_ADMIN`) — uses the separate `platformPrisma` client (TDD §4.1), the
  only module allowed to bypass tenant scoping.
- Paginated, filterable by `status`.

**US-3.3 — Suspend / reinstate a company**
As a Platform Admin, I can suspend a company (blocking its Owners/Managers/kiosks) and later reinstate it.
- `POST /platform/companies/:id/suspend` / `.../reinstate` (`PLATFORM_ADMIN`).
- Sets `Company.status`; `TenantGuard` already checks this on every request (TDD §4.1's
  `CompanySuspendedException` → 403) — this phase just needs to prove that check is real end-to-end.
- Audit-logged (platform-level, `companyId` set to the target company).

### 2.4 Feature flags

**US-4.1 — Feature catalog exists**
As the platform, I have a defined catalog of gate-able features.
- Seed `Feature` rows: `AI_SCHEDULING`, `DEVICE_AUTH_TOKENS`, `PAYROLL_ADJUSTMENTS` (keys anticipated by
  later phases; `defaultEnabled=false` for all — nothing in this phase actually gates behavior on them yet,
  but the catalog and service must exist and be tested now since Phase 3+ depends on it).

**US-4.2 — Resolve effective flags**
As any backend module (in later phases), I can ask "is feature X enabled for company Y" and get the right
answer through override → plan → default resolution.
- `FeatureFlagService.isEnabled(companyId, key)` per TDD §7.2, Redis-cached (5min TTL), using
  `NoopPlanContextResolver` (TDD §7.1) since `billing` doesn't exist yet.
- `@RequiresFeature('KEY')` decorator + guard implemented (no real gated endpoint to attach it to yet in
  this phase — tested directly against a throwaway test controller in the e2e spec, per TDD §11's
  `feature-flags.e2e-spec.ts`).

**US-4.3 — Platform Admin manages overrides**
As a Platform Admin, I can view and set a company's feature flag overrides.
- `GET /platform/companies/:id/feature-flags` (`PLATFORM_ADMIN`) — effective flags (catalog + override).
- `PUT /platform/companies/:id/feature-flags/:key` (`PLATFORM_ADMIN`) — only write path for
  `CompanyFeatureFlag` (FDD §5) — no other endpoint anywhere may write this table.
- Cache invalidated on write (`redis.del`).
- Audit-logged.

### 2.5 Notifications (supporting `notifications` module)

**US-5.1 — Transactional email delivery**
As the platform, verification/reset/invite emails actually get sent and bounces don't damage sender
reputation.
- `NotificationsService` wraps AWS SES SDK; three templates (`email-verification`, `password-reset`,
  `invite`) per TDD §6.6.
- SNS bounce/complaint → BullMQ processor → `EmailSuppression` row; `send()` no-ops (logs, doesn't throw)
  against a suppressed address.
- Local dev: a fake/console-logging SES adapter behind the same interface, so `docker-compose` dev doesn't
  need real AWS creds (mirrors `PaymentProviderAdapter`'s test-double pattern in BILLING_FDD).

## 3. Frontend user stories

### 3.1 `web-admin`

**US-F1.1 — Sign up**
As a prospective customer, I can fill out a signup form and land in the app already logged in.
- `SignupPage` (`/signup`) → `SignupView` (email/password/companyName form, `zod` schema against
  `packages/types`' `SignupRequestDto` shape) → on success, `AuthContext` populated, redirect to dashboard.

**US-F1.2 — Log in**
As a returning user, I can log in and reach my dashboard.
- `LoginPage` (`/login`) → `LoginView` → on success, redirect to dashboard; on failure, inline error (no
  account-enumeration wording).

**US-F1.3 — Verify email banner**
As a logged-in but unverified user, I see a persistent (non-blocking) banner prompting me to verify, with a
resend action.
- Rendered in `AppShell` when `useAuthContext().user.emailVerifiedAt` is null — this is a read of auth
  state at the Page/View layer, not inside a pure component (per the pure-component invariant).

**US-F1.4 — Forgot/reset password**
As a user who forgot their password, I can request a reset link and set a new password via a page reached
from the emailed link.
- `ForgotPasswordPage`, `ResetPasswordPage` (`/reset-password?token=...`).

**US-F1.5 — Invite a co-owner (OWNER-only, this phase)**
As a Company Owner, I can invite another person as co-owner from a simple settings page.
- `TeamManagementPage` (`/companies/:companyId/team`) — **narrowed for this phase**: `InviteFormDialog`
  shows only email input, no role selector, no restaurant picker (role is implicitly `OWNER`) — the full
  `InviteFormDialog` with role/restaurant fields (Frontend TDD §12) ships in the Phase 2 plan once
  `Restaurant` exists.
- `TeamManagementView` calls `useTeamManagement(companyId)`, renders `DataTable` of `TeamMemberRow`s +
  revoke action behind `ConfirmDialog` (shared component, per Frontend TDD §12).
- Route guard: `useRequireRole(['OWNER'])`.

### 3.2 `web-platform`

**US-F2.1 — Platform Admin login**
As a Platform Admin, I have a separate login page (this app is never reachable by Company users).
- `LoginPage` (`/login`) in `web-platform` — same pattern as `web-admin`'s but posts against the same
  `/auth/login`; a non-platform-admin JWT is simply not granted access to any `web-platform` route (route
  guard checks `user.isPlatformAdmin`).

**US-F2.2 — Company list with suspend/reinstate**
As a Platform Admin, I can see all companies and suspend/reinstate any of them.
- `CompaniesPage` → `CompaniesView` (calls a new `useCompanyAdmin` composed hook) → `DataTable` of
  `CompanyRow`s (Frontend TDD §3.4) with a suspend/reinstate action behind `ConfirmDialog`.

**US-F2.3 — Feature flag administration**
As a Platform Admin, I can view and toggle any company's feature flag overrides.
- `FeatureFlagsPage` (`/companies/:companyId/feature-flags`) → `FeatureFlagsView` (calls new
  `useFeatureFlagAdmin` composed hook, Frontend TDD §4.2) → `DataTable` of `FeatureFlagRow`s (Frontend
  TDD §3.4) — this component/page must never be reachable from `web-admin`'s router (FDD §5).

### 3.3 `web-kiosk`

No changes this phase.

## 4. Testing (owned by backend-engineer/frontend-engineer, verified by qa)

- `tenant-isolation.e2e-spec.ts` — Company A cannot read/write Company B's `Company`/`CompanyMembership`
  data through any endpoint above; asserts the app's DB role is non-superuser (RLS matters).
- `feature-flags.e2e-spec.ts` — override → plan(noop) → default resolution order; a
  `@RequiresFeature`-gated test endpoint is unreachable without the flag; no endpoint other than
  `PUT /platform/companies/:id/feature-flags/:key` can write `CompanyFeatureFlag`.
- `auth.e2e-spec.ts` — signup/login/refresh-rotation/reuse-detection/verify-email/forgot-reset, each with
  the acceptance criteria listed in §2.1.
- `invite-flow.e2e-spec.ts` (OWNER-only scope) — send/accept (new user + existing user branches)/expired/
  consumed/revoke/last-owner-guard.
- `company-audit-log.e2e-spec.ts` — Owner sees company-scoped entries; entries exist for every audited
  write in §2.
- Frontend: RTL tests per component/View per the layer matrix (Frontend TDD §8) for every component/view/
  page listed in §3 above; `useTeamManagement`/`useCompanyAdmin`/`useFeatureFlagAdmin` composed-hook tests
  mock `packages/api-client`.

## 5. Sequencing

1. Backend and frontend engineers work in parallel — frontend can build against `packages/types` DTOs and
   mocked `packages/api-client` responses before the real endpoints exist, since both are new to this phase
   (no pre-existing contract to block on).
2. Integration checkpoint: `packages/api-client` regenerated against the real OpenAPI spec once
   `apps/api` endpoints exist; frontend swaps mocks for the real generated client.
3. `reviewer` checks both diffs against the fixed invariants (tenant scoping, DTO expose/exclude, audit
   coverage, frontend layering) before either is considered done.
4. `qa` runs and extends the suite matrix in §4 against real dockerized Postgres/Redis.
5. Escalate to `product-owner` only if something here turns out to need a decision the FDD/TDD haven't
   already made (none anticipated for this phase's scope as written).
