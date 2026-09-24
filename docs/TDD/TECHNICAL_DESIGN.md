# Shift Tracker SaaS — Technical Design Document

Status: Draft v1 (pending review)
Source spec: [`FEATURE_DESIGN.md`](../FEATURE_DESIGN.md) (FDD) — this document elaborates that spec's *what/why* into *how*: schema, API surface, algorithms, and sequencing. Section numbers below are independent of the FDD's; cross-references cite the FDD section in parentheses, e.g. "(FDD §6)".

## 1. Purpose

The FDD fixes the product shape and the architectural decisions that were actually debated (multi-tenancy model, feature flags vs. payroll policy, device trust). This document fixes everything an engineer needs to start building against a stable contract: the Prisma schema, the module/endpoint map, the concrete algorithms for payroll adjustment and tenant scoping, the WebSocket event catalog, and the Redis key layout. Where the FDD leaves a decision implicit ("computed once at clock-out"), this document makes it explicit (the exact formula, in what order, stored where).

Nothing here should contradict the FDD. If a decision made here turns out to need a product-level tradeoff the FDD didn't already settle, that's a signal to go back and amend the FDD first, not to quietly decide it here.

## 2. Architecture Overview

```
                         ┌─────────────────────────────────────────┐
                         │              apps/api (NestJS)           │
                         │                                          │
  apps/web-kiosk  ──────▶│  HTTP (REST)         WS (Socket.io)      │◀────── apps/web-admin
  apps/web-platform ────▶│                                          │
                         │  Guards → Controllers → Services →       │
                         │  Repositories (Prisma)                    │
                         └───────────────┬──────────────┬───────────┘
                                         │              │
                              ┌──────────▼───┐   ┌──────▼───────┐
                              │  PostgreSQL   │   │    Redis      │
                              │ (RLS enabled) │   │ (4 uses, §12) │
                              └───────────────┘   └───────────────┘
                                                          ▲
                                                   ┌──────┴───────┐
                                                   │ BullMQ worker │
                                                   │ (same process │
                                                   │  or separate) │
                                                   └───────────────┘
```

Single NestJS app (`apps/api`) exposes both REST controllers and a Socket.io gateway from one process in dev; BullMQ workers can be split into a separate process at scale (queue consumer is decoupled from the HTTP server by design — see §9). All three frontends talk to the same backend; there is no per-app backend.

## 3. Database Schema (Prisma)

Full `schema.prisma` model set implementing FDD §4.2. Field types/nullability are decided here; the FDD only listed field names.

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum CompanyMembershipRole {
  OWNER
}

enum PlanStatus {
  ACTIVE      // billing seam (FDD §3) — unused until Billing FDD lands
  NONE
}

enum CompanyStatus {
  ACTIVE
  SUSPENDED   // Platform Admin action, reversible; distinct from isDeleted (FDD §4.2)
}

enum InviteRole {
  OWNER
  MANAGER
}

enum ShiftSource {
  MANUAL
  AI_GENERATED
}

enum PolicyScope {
  COMPANY
  RESTAURANT
}

enum RoundingDirection {
  NEAREST
  UP
  DOWN
}

// *Revision note (2026-09-24): added for payroll period locking, now in scope (FDD §3, §8.3/§8.4 below).
enum PayrollPeriodStatus {
  OPEN
  LOCKED
}

model User {
  id                String    @id @default(uuid())
  email             String    @unique
  passwordHash      String
  emailVerifiedAt   DateTime?
  isPlatformAdmin   Boolean   @default(false)
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  ownedCompanies    Company[]            @relation("CompanyOwner")
  memberships       CompanyMembership[]
  restaurantManagers RestaurantManager[]
  auditLogs         AuditLog[]           @relation("AuditActor")
  updatedFlags      CompanyFeatureFlag[] @relation("FlagUpdatedBy")
  refreshTokens     RefreshToken[]
  sentInvites       Invite[]             @relation("InviteSender")

  @@index([email])
}

model RefreshToken {
  id          String    @id @default(uuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id])
  tokenHash   String    @unique
  revokedAt   DateTime?
  expiresAt   DateTime
  createdAt   DateTime  @default(now())

  @@index([userId])
}

model Company {
  id           String    @id @default(uuid())
  name         String
  slug         String    @unique
  status       CompanyStatus @default(ACTIVE) // resolves gap flagged in review: suspend/reinstate had no backing field
  planStatus   PlanStatus @default(NONE)
  ownerUserId  String
  owner        User      @relation("CompanyOwner", fields: [ownerUserId], references: [id])
  isDeleted    Boolean   @default(false)
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt

  memberships       CompanyMembership[]
  restaurants       Restaurant[]
  featureFlags      CompanyFeatureFlag[]
  payrollPolicies   PayrollAdjustmentPolicy[]
  auditLogs         AuditLog[]
  invites           Invite[]

  @@index([slug])
}

model CompanyMembership {
  id        String                 @id @default(uuid())
  userId    String
  companyId String
  role      CompanyMembershipRole
  user      User                   @relation(fields: [userId], references: [id])
  company   Company                @relation(fields: [companyId], references: [id])
  createdAt DateTime               @default(now())

  @@unique([userId, companyId])
  @@index([companyId])
}

model Restaurant {
  id                  String    @id @default(uuid())
  companyId           String
  company             Company   @relation(fields: [companyId], references: [id])
  name                String
  address              String
  timezone             String   // IANA tz, e.g. "America/New_York" — all shift/timelog math is done in this tz
  deviceAuthRequired   Boolean  @default(false)
  isDeleted            Boolean  @default(false)
  createdAt            DateTime @default(now())
  updatedAt            DateTime @updatedAt

  managers    RestaurantManager[]
  staff       Staff[]
  shifts      Shift[]
  timeLogs    TimeLog[]
  devices     Device[]
  enrollmentCodes DeviceEnrollmentCode[]
  payrollPolicies PayrollAdjustmentPolicy[]

  @@index([companyId])
}

model RestaurantManager {
  id           String     @id @default(uuid())
  userId       String
  restaurantId String
  companyId    String     // denormalized (FDD §4.3) — this join table is tenant-owned like any
                            // other; added so it actually gets both enforcement layers (§4.1/§4.2)
                            // instead of silently falling outside both
  user         User       @relation(fields: [userId], references: [id])
  restaurant   Restaurant @relation(fields: [restaurantId], references: [id])
  createdAt    DateTime   @default(now())

  @@unique([userId, restaurantId])
  @@index([restaurantId])
  @@index([companyId])
}

model Staff {
  id                String    @id @default(uuid())
  restaurantId      String
  companyId         String    // denormalized (FDD §4.3)
  restaurant        Restaurant @relation(fields: [restaurantId], references: [id])
  name              String
  pinHash           String
  weeklyHourCap     Decimal?  @db.Decimal(6, 2)
  employmentDetails Json?     // free-form — title, hourly rate display, etc.; not used in payroll math
  isDeleted         Boolean   @default(false)
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  shifts    Shift[]
  timeLogs  TimeLog[]

  @@index([companyId])
  @@index([restaurantId])
  @@unique([restaurantId, pinHash]) // PIN uniqueness is per-restaurant, not global
}

model Shift {
  id           String      @id @default(uuid())
  restaurantId String
  companyId    String
  staffId      String
  restaurant   Restaurant  @relation(fields: [restaurantId], references: [id])
  staff        Staff       @relation(fields: [staffId], references: [id])
  startTime    DateTime
  endTime      DateTime
  source       ShiftSource @default(MANUAL)
  draftBatchId String?     // set only for source=AI_GENERATED, until published (§11)
  publishedAt  DateTime?   // null = draft, excluded from staff/kiosk-facing queries (§11)
  isDeleted    Boolean     @default(false)
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt

  @@index([companyId])
  @@index([restaurantId, startTime])
  @@index([staffId, startTime])
  @@index([draftBatchId])
}

model TimeLog {
  id                       String    @id @default(uuid())
  restaurantId             String
  companyId                String
  staffId                  String
  restaurant               Restaurant @relation(fields: [restaurantId], references: [id])
  staff                    Staff      @relation(fields: [staffId], references: [id])
  clockInAt                DateTime
  clockOutAt               DateTime?
  breaks                   Break[]    // §8; replaces the single breakStartAt/breakEndAt pair, see revision note below
  breakMinutes             Int?       // computed at clock-out, §8 — now summed across all Break rows
  paidMinutes              Int?       // computed at clock-out, §8
  adjustmentPolicySnapshot Json?      // full PayrollAdjustmentPolicy fields as applied, §8
  payrollPeriodId          String?    // §8.3 — set once a PayrollPeriod covering clockInAt exists; gates correction
  deviceId                 String?
  device                   Device?    @relation(fields: [deviceId], references: [id])
  abandonedAlertSentAt     DateTime?  // set once the §8.4 alert fires, so it never re-fires for the same TimeLog
  autoClosedAt             DateTime?  // set if §8.4's safety-net auto-close wrote clockOutAt, not the staff member
  isDeleted                Boolean    @default(false)
  createdAt                DateTime   @default(now())
  updatedAt                DateTime   @updatedAt

  @@index([companyId])
  @@index([restaurantId, clockInAt])
  @@index([staffId, clockInAt])
}

// *Revision note (2026-09-24): "Multiple breaks per shift," previously out of scope (FDD §3), is now
// in scope by product decision. New child entity, replacing TimeLog.breakStartAt/breakEndAt:
model Break {
  id           String   @id @default(uuid())
  timeLogId    String
  timeLog      TimeLog  @relation(fields: [timeLogId], references: [id])
  breakStartAt DateTime
  breakEndAt   DateTime?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([timeLogId])
}
// Migration note: a backfill migration copies each existing TimeLog's non-null breakStartAt/breakEndAt
// pair into a single Break row, then drops the two columns from TimeLog. §8.1's computePaidMinutes
// sums breakMinutes across all of a TimeLog's Break rows instead of deriving it from one pair — the
// "explicit break minutes always count first, auto-deduct is a no-explicit-break fallback" rule (§8.1)
// is otherwise unchanged.

// *Revision note (2026-09-24): "Payroll period locking," previously out of scope (FDD §3), is now in
// scope by product decision. New entity gating §8.3's correction endpoint:
model PayrollPeriod {
  id           String            @id @default(uuid())
  restaurantId String
  companyId    String
  restaurant   Restaurant        @relation(fields: [restaurantId], references: [id])
  periodStart  DateTime
  periodEnd    DateTime
  status       PayrollPeriodStatus @default(OPEN) // OPEN | LOCKED
  lockedAt     DateTime?
  lockedByUserId String?
  reopenedAt   DateTime?
  reopenedByUserId String?
  createdAt    DateTime          @default(now())
  updatedAt    DateTime          @updatedAt

  @@index([companyId])
  @@unique([restaurantId, periodStart, periodEnd])
}

model Device {
  id              String    @id @default(uuid())
  restaurantId    String
  companyId       String
  restaurant      Restaurant @relation(fields: [restaurantId], references: [id])
  secretHash      String     // hash of the enrollment secret used to mint currentTokenId
  currentTokenId  String     @unique // jti of the currently-valid device JWT; rotated on re-enrollment
  revokedAt       DateTime?
  lastSeenAt      DateTime?
  isDeleted       Boolean    @default(false)
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt

  timeLogs TimeLog[]

  @@index([companyId])
  @@index([restaurantId])
}

model DeviceEnrollmentCode {
  id           String    @id @default(uuid())
  restaurantId String
  companyId    String
  restaurant   Restaurant @relation(fields: [restaurantId], references: [id])
  code         String     // 6-digit; uniqueness while unconsumed is enforced by a hand-added
                            // partial index (see migration note below), not a plain @@unique —
                            // a consumed/expired code's value must remain reusable, or the
                            // restaurant's codespace would exhaust permanently over the product's life
  expiresAt    DateTime   // createdAt + 10 minutes
  consumedAt   DateTime?
  createdAt    DateTime   @default(now())

  @@index([companyId])
}

model Invite {
  id             String    @id @default(uuid())
  companyId      String
  company        Company   @relation(fields: [companyId], references: [id])
  restaurantId   String?   // null for a CompanyMembership(OWNER) invite; set for a RestaurantManager invite (§6.4)
  invitedEmail   String
  tokenHash      String    @unique // raw token only ever exists in the emailed link, never stored (§6.4)
  role           InviteRole // explicit OWNER | MANAGER — resolves review finding: the original field reused CompanyMembershipRole and relied on "restaurantId is set" as an implicit signal for MANAGER, which meant the field's own value could contradict what it actually granted
  invitedByUserId String
  invitedBy      User      @relation("InviteSender", fields: [invitedByUserId], references: [id])
  expiresAt      DateTime  // createdAt + 7 days
  consumedAt     DateTime?
  createdAt      DateTime  @default(now())

  @@index([companyId])
  @@index([invitedEmail])
}

model AuditLog {
  id           String    @id @default(uuid())
  companyId    String?   // nullable for platform-level actions (FDD §4.2)
  company      Company?  @relation(fields: [companyId], references: [id])
  restaurantId String?   // denormalized when the audited entity belongs to one restaurant (resolves Manager-visibility gap flagged in review, §5)
  actorUserId  String
  actor        User      @relation("AuditActor", fields: [actorUserId], references: [id])
  action       String    // e.g. "restaurant.created", "feature_flag.updated"
  entityType   String
  entityId     String
  metadata     Json?
  createdAt    DateTime  @default(now())

  @@index([companyId, createdAt])
  @@index([entityType, entityId])
  @@index([restaurantId, createdAt])
}

model Feature {
  key            String   @id // e.g. "AI_SCHEDULING"
  description    String
  defaultEnabled Boolean  @default(false)
  createdAt      DateTime @default(now())

  flags CompanyFeatureFlag[]
}

model CompanyFeatureFlag {
  id             String   @id @default(uuid())
  companyId      String
  featureKey     String
  company        Company  @relation(fields: [companyId], references: [id])
  feature        Feature  @relation(fields: [featureKey], references: [key])
  enabled        Boolean
  updatedByUserId String
  updatedBy      User     @relation("FlagUpdatedBy", fields: [updatedByUserId], references: [id])
  updatedAt      DateTime @updatedAt

  @@unique([companyId, featureKey])
  @@index([companyId])
}

model PayrollAdjustmentPolicy {
  id                             String            @id @default(uuid())
  scope                          PolicyScope
  companyId                      String
  restaurantId                   String?           // required if scope=RESTAURANT, null if scope=COMPANY
  company                        Company           @relation(fields: [companyId], references: [id])
  restaurant                     Restaurant?        @relation(fields: [restaurantId], references: [id])
  roundingIncrementMinutes       Int               @default(0) // 0 = no rounding
  roundingDirection               RoundingDirection @default(NEAREST)
  gracePeriodMinutes              Int               @default(0)
  autoDeductBreakMinutes          Int               @default(0)
  autoDeductBreakThresholdMinutes Int?              // null = auto-deduct never triggers
  createdAt                      DateTime          @default(now())
  updatedAt                      DateTime          @updatedAt

  @@index([companyId])
  @@index([restaurantId])
  @@unique([companyId], name: "uniq_company_policy", map: "uniq_company_scope_policy") // one COMPANY-scope row per company; app enforces via scope check since Prisma can't partial-unique easily — see migration note below
  @@unique([restaurantId], name: "uniq_restaurant_policy")
}
```

**Migration note on the partial unique constraints above:** Prisma doesn't support a `WHERE ...` partial unique index directly from the schema DSL. The generated migration must be hand-edited to add partial unique indexes, in three places:

```sql
-- PayrollAdjustmentPolicy (§3): one COMPANY-scope row per company, one RESTAURANT-scope row per restaurant
CREATE UNIQUE INDEX uniq_company_scope_policy ON "PayrollAdjustmentPolicy" ("companyId") WHERE scope = 'COMPANY';
CREATE UNIQUE INDEX uniq_restaurant_scope_policy ON "PayrollAdjustmentPolicy" ("restaurantId") WHERE scope = 'RESTAURANT';

-- DeviceEnrollmentCode (§3): a code value must be unique per restaurant only while unconsumed —
-- a plain @@unique([restaurantId, code]) would permanently retire a value the first time it's used
CREATE UNIQUE INDEX uniq_active_enrollment_code ON "DeviceEnrollmentCode" ("restaurantId", "code") WHERE "consumedAt" IS NULL;

-- TimeLog (§3): at most one OPEN TimeLog per staff member, resolves a double-clock-in gap flagged
-- in review — without this, two concurrent clock-in requests for the same staff could each create
-- their own open TimeLog, silently double-paying that time once both later close
CREATE UNIQUE INDEX uniq_one_open_timelog_per_staff ON "TimeLog" ("staffId") WHERE "clockOutAt" IS NULL;
```
These are the only three places in the schema where a raw SQL migration edit is required — flag all three in the PRs that introduce the `payroll-policies`, `devices`, and `timelogs` modules respectively, so reviewers don't regenerate over them. `StaffService.clockIn()` (§5) catches the resulting unique-violation on the third one and maps it to a typed `AlreadyClockedInException` → HTTP 409, rather than a raw DB error reaching the kiosk.

## 4. Multi-Tenancy Enforcement (implements FDD §4.3)

### 4.1 Prisma middleware (primary layer)

```typescript
// apps/api/src/common/tenant/tenant.middleware.ts
const TENANT_SCOPED_MODELS = new Set([
  'Restaurant', 'Staff', 'Shift', 'TimeLog', 'Device',
  'DeviceEnrollmentCode', 'CompanyFeatureFlag', 'PayrollAdjustmentPolicy',
  'RestaurantManager', 'Invite',
]);

export function tenantScopingMiddleware(getCompanyId: () => string | undefined) {
  return async (params: Prisma.MiddlewareParams, next: (params: Prisma.MiddlewareParams) => Promise<any>) => {
    if (!TENANT_SCOPED_MODELS.has(params.model ?? '')) return next(params);
    const companyId = getCompanyId();
    if (!companyId) throw new Error(`Tenant-scoped query on ${params.model} with no companyId in request context`);

    if (['findUnique', 'findFirst', 'findMany', 'count', 'updateMany', 'deleteMany'].includes(params.action)) {
      params.args.where = { ...params.args.where, companyId };
    }
    if (['create'].includes(params.action)) {
      params.args.data = { ...params.args.data, companyId };
    }
    if (['update', 'delete'].includes(params.action)) {
      // where must already scope by id; add companyId so a cross-tenant id can never match
      params.args.where = { ...params.args.where, companyId };
    }
    return next(params);
  };
}
```

`getCompanyId()` reads from a request-scoped `AsyncLocalStorage` populated by `TenantGuard` (a Nest guard that runs before every controller method, resolving `companyId` from `req.user.companyId` for admin-app JWTs or `req.device.companyId` for kiosk device tokens). `platform-admin` module's repositories construct a **separate** `PrismaClient` instance without this middleware attached — this is the only place cross-tenant queries are legal, per FDD §8.1.

**Fail-closed, not fail-open:** the middleware throws if `companyId` is missing rather than skipping the filter — a missing tenant context must never silently return unscoped data. `platform-admin`'s unscoped client is a distinct, explicitly-named instance (`platformPrisma`), never the default injected `PrismaService`, so there is no code path where "forgot to call `TenantGuard`" degrades into "leaked cross-tenant data."

**Suspension check (resolves gap flagged in review):** `TenantGuard` also loads the resolved company's `status` (FDD §4.2, §3's `CompanyStatus`) and throws `CompanySuspendedException` → HTTP 403 if it's `SUSPENDED`, before the request reaches the Prisma tenant-scoping middleware or any handler — a `POST /platform/companies/:id/suspend` that only flips a field with nothing reading it would be suspend-in-name-only. This check runs for both admin-app JWTs and kiosk device tokens, since a suspended company's kiosks must stop punching too, not just its `web-admin` users. `PLATFORM_ADMIN`-scoped requests (via `platformPrisma`, which never goes through `TenantGuard`) are exempt by construction — a Platform Admin must be able to inspect and reinstate a suspended company.

### 4.2 Row-Level Security (defense-in-depth layer)

Applied via raw SQL in a migration, one policy per tenant table:

```sql
ALTER TABLE "Restaurant" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Restaurant"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);
-- repeated for Staff, Shift, TimeLog, Device, DeviceEnrollmentCode,
-- CompanyFeatureFlag, PayrollAdjustmentPolicy, RestaurantManager, Invite
```

`PrismaService` wraps every request in `$transaction` and runs `SET LOCAL app.current_company_id = $1` as the first statement, using the same `companyId` `TenantGuard` resolved. The app's database role used by `PrismaClient` must **not** be a superuser/`BYPASSRLS` role — RLS is a no-op for roles with that attribute, so verifying the connection role in CI is part of the `tenant-isolation.e2e-spec.ts` suite (FDD §4.3), not just the query-level assertions.

*Revision note (Phase 1 closeout decision, 2026-09-07):* The non-superuser role requirement is not an open question — it is a prescriptive design constraint in this section. Implementation is now assigned to Phase 1 closeout before Phase 2 begins: migrate `docker-compose.yml` to create an app-scoped Postgres role (non-superuser, `NOINHERIT`) with explicit `SELECT/INSERT/UPDATE/DELETE` on tenant-scoped tables, secure the role's password in CI environment (or `.env.local` in dev), and verify via `tenant-isolation.e2e-spec.ts` that the connected role is non-superuser (`SELECT rolbypassrls FROM pg_roles WHERE ...` assertion). This completes the defense-in-depth RLS layer while application-layer tenant scoping is fresh and proven (59/59 tests passing at Phase 1 completion).

*Revision note (RLS bootstrap-lookup exception, product-owner decision, 2026-09-08):* wiring real RLS enforcement into `PrismaClient` (the `rls-session-context.extension.ts` client extension, superseding the `$transaction`/`SET LOCAL` description above at the implementation level, same contract) surfaced a gap this section didn't originally anticipate: `CompaniesService.acceptInvite` and `DevicesService.redeemEnrollmentCode` each look up a row on an RLS-protected table (`Invite`, `DeviceEnrollmentCode`) *in order to discover* `companyId`/`restaurantId` in the first place — before `runWithTenantContext()` has anything to set `app.current_company_id` from. Both are unauthenticated-by-design endpoints (§5's `POST /devices/redeem` row: "the one unauthenticated write on `Device`"; `/invites/:token/accept`, same section). `current_setting('app.current_company_id', true)` is correctly NULL at that point, and RLS fail-closed-refuses the read — architecturally correct for every other query, wrong for these two "discover my own tenant" lookups specifically.

Decided: a narrow, explicitly-named bypass, not a change to which tables carry a `tenant_isolation` policy. This section already has exactly one precedent for a named exception to tenant scoping — §5's platform-admin module, "the only module allowed to bypass tenant scoping (§4.1)," via `platformPrisma`. The invite-accept and enrollment-redeem bootstrap lookups get a second, equally explicit exception on the same shape: a dedicated `prisma.$queryRaw` read (bypassing the RLS-wrapped ORM delegate, not the RLS policy itself) that fetches only the single `Invite`/`DeviceEnrollmentCode` row by its raw token/code column — no other row or table is ever read this way. The instant that row resolves `companyId` (and `restaurantId` for enrollment), `runWithTenantContext()` is entered and every subsequent statement in the request — the `consumedAt`/accept write, the audit-log write, anything else — goes through the normal RLS-protected path identically to every other request in the system.

Rejected: dropping `Invite`/`DeviceEnrollmentCode` from the `tenant_isolation` policy list (i.e., leaving these two tables unprotected by RLS generally). The token/code's entropy is a real, load-bearing authorization control for the one row it names — that's already the justification §5 gives for skipping *rate-limiting* on invite-accept ("the token is a 256-bit random value... brute-forcing it is not a practical attack"). But RLS's job in this codebase, per this section's opening rationale, is defense-in-depth against a *different* failure mode: an app-layer bug that omits a `companyId` filter somewhere else against the same table — a future list endpoint, a careless join, a copy-pasted query. Removing RLS from `Invite`/`DeviceEnrollmentCode` would silently disable that protection for every other current and future query against them, not just the two bootstrap reads that actually need the exception — that's the fail-open shape §4.1 already rejects for everything else. A two-line named bypass on exactly the bootstrap read keeps the blanket policy, and its defense-in-depth value, intact everywhere else on both tables.

*Revision note (RLS bootstrap-lookup exception, product-owner decision, 2026-09-08, SUPERSEDES the above two paragraphs):* The 2026-09-08 decision above was based on a mistaken premise about how Postgres RLS interacts with `$queryRaw`, and has been empirically falsified: `shift_tracker_app` has no `BYPASSRLS` attribute (this is a prescriptive constraint from the very first revision note in this section, verified in CI), and RLS is enforced by the database/role, not by which client API issues the SQL. A `prisma.$queryRaw` call over the *same connection, same role* is subject to the *identical* `USING ("companyId" = current_setting('app.current_company_id', true))` clause as the ORM delegate it was meant to route around. With `app.current_company_id` unset pre-auth, the raw-SQL bootstrap read returns zero rows every time, exactly like the ORM read it replaced — confirmed directly (an `Invite` visible via ORM inside a tenant context returned `[]` from the identical raw SQL run pre-auth) and by `invite-flow.e2e-spec.ts` / `device-trust.e2e-spec.ts` failing for exactly this reason. Raw SQL is not an RLS bypass from a non-`BYPASSRLS` role, full stop — that route is closed.

This also rules out routing the bootstrap read through `PlatformPrismaService` (`platformPrisma`, §4.1's platform-admin bypass): that client is a distinct `PrismaClient` *instance* (no tenant-scoping middleware attached), not a distinct database *role* — it connects using the same `DATABASE_URL` / `shift_tracker_app` role as every other client in this codebase (see `platform-prisma.service.ts`, `docker-compose.yml`). It bypasses the **application-layer** middleware (§4.1), which is why it works for platform-admin's queries against `Company` — a table that carries no `tenant_isolation` policy at all. It does not and cannot bypass **database-layer** RLS on `Invite`/`DeviceEnrollmentCode`, which are RLS-protected tables; a `platformPrisma.invite.findFirst(...)` pre-auth would fail identically to the raw-SQL attempt, for the identical reason. Granting `platformPrisma` a genuinely `BYPASSRLS` role instead was considered and rejected: it would turn one `PrismaClient` instance into a blanket, ungoverned bypass of RLS on all ten tenant-scoped tables (not just the two that need a bootstrap exception), directly contradicting this section's own non-superuser/non-`BYPASSRLS` constraint, and is a strictly larger, less-audited bypass surface than the need in front of us actually calls for (INFRASTRUCTURE_FDD §8/§10, BILLING_FDD §14 — don't build broader infrastructure than a real, current need justifies).

**Corrected decision:** the exception is expressed as a second, narrowly-scoped Postgres RLS policy — enforced by the database itself, not routed around it — gated on a session variable the app sets to the exact token/code being looked up, using the same `SET LOCAL`/`current_setting` mechanism this section already uses for `app.current_company_id`:

```sql
-- new migration, additive to 20260907180130_add_rls_policies — do not edit that migration file
CREATE POLICY invite_bootstrap_lookup ON "Invite"
  AS PERMISSIVE FOR SELECT
  USING ("tokenHash" = current_setting('app.bootstrap_invite_token_hash', true));

CREATE POLICY enrollment_bootstrap_lookup ON "DeviceEnrollmentCode"
  AS PERMISSIVE FOR SELECT
  USING ("code" = current_setting('app.bootstrap_enrollment_code', true));
```

Each is a second *permissive* policy on its table (Postgres combines multiple permissive policies on the same table/command with `OR`), scoped to `FOR SELECT` only — it grants no write path — and it only ever matches the single row whose token/code column equals a session variable the app deliberately sets to that exact value immediately before the one bootstrap read, then never sets again for the rest of the request. `CompaniesService.acceptInvite` / `DevicesService.redeemEnrollmentCode` go back to plain ORM reads (`prisma.invite.findFirst({ where: { tokenHash } })`) preceded by an `$executeRaw` `SET LOCAL app.bootstrap_invite_token_hash = $1` (analogous to `rls-session-context.extension.ts`'s existing `SET LOCAL app.current_company_id` step) — no `$queryRaw` detour needed. The instant the row resolves `companyId` (and `restaurantId` for enrollment), `runWithTenantContext()` is entered as before and every subsequent statement in the request goes through the normal tenant-scoped, RLS-protected path.

This preserves the defense-in-depth property the original (correctly-reasoned) rejection of "drop RLS from these two tables" was protecting: a future app-layer bug — a careless `findMany()` on `Invite` or `DeviceEnrollmentCode` missing a `companyId` filter — is *not* granted visibility by this policy, because the session variable it checks (`app.bootstrap_invite_token_hash` / `app.bootstrap_enrollment_code`) is unset (`NULL`) for every request except the one deliberate bootstrap read, and `NULL = "tokenHash"` is never true. That is a materially different, and safer, shape than a blanket "allow SELECT regardless of `companyId`" policy would have been (which was this decision's first draft and was rejected in review: RLS policies gate row visibility per-row, not per-query-shape, so a policy written as "match by tokenHash, ignore companyId" cannot distinguish "the one legitimate single-row bootstrap lookup" from "a future unscoped `findMany()`" — it would permit both identically, which is the same fail-open outcome as dropping RLS from the table). The session-variable gate is what makes the exception actually narrow.

Action items for backend-engineer: (1) new Prisma migration adding the two policies above, additive to the existing RLS migration; (2) revert `CompaniesService.acceptInvite` / `DevicesService.redeemEnrollmentCode` from the (non-functional) `$queryRaw` bootstrap read back to a plain ORM `findFirst`, preceded by the `SET LOCAL` session-variable step; (3) confirm `invite-flow.e2e-spec.ts` / `device-trust.e2e-spec.ts` pass. Route to `qa` afterward to confirm no regression on the `tenant-isolation.e2e-spec.ts` non-`BYPASSRLS`-role assertion (unaffected by this change — no role or connection changes here, only two additive per-table policies).

*Implementation note (backend-engineer, 2026-09-08):* action item (2)'s "plain ORM `findFirst`" interacts with §4.1's `tenantScopingMiddleware`, which throws unconditionally on any tenant-scoped model queried with no `companyId` in AsyncLocalStorage context — a JS-layer check, evaluated before any SQL reaches Postgres, independent of RLS. Applying the corrected decision literally (an ORM call with nothing else changed) would hit that throw before ever reaching the DB-level bootstrap policies above. Making "a plain ORM `findFirst`" actually work for all three bootstrap reads (`Invite.tokenHash`, `DeviceEnrollmentCode.code`, and `Device.id` — the third one, `device_bootstrap_lookup`, added by migration `20260908200000_add_device_rls_bootstrap_lookup_policy` for `verifyDeviceToken`/`mintDeviceToken`, same shape as the other two) required a matching narrow, explicitly-named exception at this JS layer, symmetric with the DB-layer one: `TenantContextValue` (`apps/api/src/common/tenant/tenant-context.ts`) gained a `bootstrapBypass` flag, set only via `runBootstrapBypass()`, scoped via a *nested* `tenantContextStorage.run(...)` around exactly the one bootstrap read (never mutating the outer store, so it can't leak to any later query in the same request). `tenantScopingMiddleware` checks this flag only when `companyId` is still absent: if set, it passes the query through unmodified — no throw, no `companyId` injection — instead of its normal fail-closed throw; if absent, the throw behaves exactly as before for every other tenant-scoped query in the system. Row visibility for the bypassed query is still governed exclusively by the matching Postgres `*_bootstrap_lookup` policy, never by this flag — skipping the JS middleware means "don't pre-emptively block/filter," not "grant access." The three call sites now share one helper, `bootstrapLookup()` (`apps/api/src/common/prisma/bootstrap-lookup.ts`), that batches the `set_config(...)` step and the ORM read into one array-form `$transaction` and wraps both in `runBootstrapBypass()`.

*Revision note (backend-engineer, 2026-09-15):* two more call sites have joined the `bootstrapLookup()` pattern above since the 2026-09-08 note, bringing the total to five, not three. (1) BILLING_FDD's `BillingEventHandler` resolves `companyId` for every webhook event type except `SUBSCRIPTION_CREATED` via `Subscription.providerSubscriptionId`/`providerCustomerId` (`subscription_bootstrap_lookup` policy, migration `20260915000000_add_subscription_bootstrap_lookup_policy`) — same single-row-by-unique-value shape as the original three. (2) A genuine bug found in `AuthService.fetchMembershipsAndAssignments` (called from `POST /auth/login` and `POST /auth/refresh`, both pre-auth by construction): it queries `RestaurantManager.userId` to discover which restaurant(s) a Restaurant-Manager-only user (no `CompanyMembership` row) is assigned to, but `RestaurantManager` is in `TENANT_SCOPED_MODELS` — this 500'd every login/refresh for every user until fixed. `RestaurantManager.userId` now goes through `bootstrapLookup()` too (`restaurant_manager_bootstrap_lookup` policy, migration `20260915020000_add_restaurant_manager_rls_bootstrap_lookup_policy`), with one shape difference worth calling out: it's a `findMany` admitting every row for one `userId` (a user can manage more than one restaurant), not a `findFirst` admitting exactly one row for one unique token/code/id — the RLS policy predicate is `"userId" = current_setting(...)` rather than an equality gating a single unique row, but the "second PERMISSIVE policy gated on a session variable set immediately before the read" shape is otherwise identical. (Restaurant names for those rows are resolved in a separate, ordinary tenant-scoped read per distinct `companyId` — not inside the bootstrap-bypassed read itself — since `Restaurant` carries no bootstrap policy of its own and would otherwise be silently filtered to zero rows by its own `tenant_isolation` policy.)

## 5. API Surface

REST, one controller per FDD §8.1 module. `@Roles(...)` values reference FDD §7.4's fixed set. Table lists the endpoints that aren't self-evident CRUD; standard CRUD (list/get/create/update/delete on Restaurant/Staff/Shift) follows `GET/POST /restaurants`, `GET/PATCH/DELETE /restaurants/:id` conventions and is omitted here for brevity.

| Module | Method & Path | Guard | Notes |
|---|---|---|---|
| auth | `POST /auth/signup` | none | Creates `User` + `Company` + `CompanyMembership(OWNER)` in one transaction (FDD §7.1); emits `CompanyCreatedEvent` post-commit for `billing` to consume once it exists (§7.4) |
| auth | `POST /auth/login` | none | Returns access JWT + sets refresh cookie |
| auth | `POST /auth/refresh` | refresh cookie | Rotates refresh token; old token hash marked revoked |
| auth | `POST /auth/verify-email` | none | Consumes emailed token, sets `emailVerifiedAt` |
| auth | `POST /auth/forgot-password` / `POST /auth/reset-password` | none | Standard flow |
| auth | `POST /auth/mfa/enroll`, `POST /auth/mfa/verify`, `POST /auth/mfa/disable`, `POST /auth/mfa/challenge` | authenticated (enroll/verify/disable); `mfaChallengeToken` (challenge) | *Revision note (2026-09-24): MFA, now in scope — §6.8 |
| timelogs | `POST /payroll-periods/:id/lock`, `POST /payroll-periods/:id/reopen` | `OWNER` | *Revision note (2026-09-24): payroll period locking, now in scope — §8.3 |
| users / staff | `POST /me/data-export`, `POST /staff/:id/data-export` | authenticated self / `OWNER, MANAGER` (own restaurant) | *Revision note (2026-09-24): GDPR/CCPA data lifecycle, now in scope — see FDD §8.2. Returns a downloadable export bundle of the subject's own records |
| users / staff | `POST /me/erase`, `POST /staff/:id/erase` | authenticated self (with re-auth) / `OWNER` | *Revision note (2026-09-24): right-to-erasure, now in scope — see FDD §8.2. Distinct from `isDeleted`: irreversibly scrubs PII, retains non-PII payroll aggregates |
| staff | `POST /staff/:id/clock-in`, `POST /staff/:id/clock-out`, `POST /staff/:id/break-start`, `POST /staff/:id/break-end` | Device token (kiosk) | Writes `TimeLog`; clock-out triggers §8.1 computation and §8.5's weekly-cap alert check; `clock-in` returns 409 (`AlreadyClockedInException`) if the staff member already has an open `TimeLog` (resolves double-clock-in gap flagged in review, §3's partial unique index) |
| staff | `GET /staff/:id/current-status` | Device token (kiosk) | New (product-owner, 2026-09-08, resolves 409-resync gap flagged in review — see §9's revision note). Read-only lookup of `staffId`'s real current punch state, derived from the same data the punch endpoints already write: `CLOCKED_OUT` (no open `TimeLog`), `CLOCKED_IN` (open `TimeLog`, no open break segment), or `ON_BREAK` (open `TimeLog`, open break segment). Same device/tenant scoping as the four punch endpoints above — no new guard concept. Exists to resync verified truth after a 409 race, not for polling; the kiosk calls it only in response to a punch call's 409, never on an interval. |
| devices | `POST /devices/enrollment-codes` | `OWNER, MANAGER` | Generates 10-min single-use code (FDD §7.3 step 1) |
| devices | `POST /devices/redeem` | none (device-secret in body) | The one unauthenticated write on `Device` (FDD §7.3 step 2); rate-limited (§12.3) |
| devices | `POST /devices/:id/revoke` | `OWNER, MANAGER` | Sets `revokedAt`; device's next request with old token is rejected |
| schedules-ai | `POST /restaurants/:id/schedules/ai-generate` | `OWNER, MANAGER` + `@RequiresFeature('AI_SCHEDULING')` | Enqueues BullMQ job, returns `jobId` immediately (FDD §8.5) |
| schedules-ai | `POST /restaurants/:id/schedules/ai-generate/:jobId/publish` | `OWNER, MANAGER` | Converts a reviewed AI batch from draft to published `Shift` rows |
| feature-flags | `GET /platform/companies/:id/feature-flags` | `PLATFORM_ADMIN` | Effective flags (catalog default + override) |
| feature-flags | `PUT /platform/companies/:id/feature-flags/:key` | `PLATFORM_ADMIN` | Only write path for `CompanyFeatureFlag` (FDD §5) |
| payroll-policies | `GET/PUT /companies/:id/payroll-policy` | `OWNER` | Company-scope policy |
| payroll-policies | `GET/PUT /restaurants/:id/payroll-policy` | `OWNER, MANAGER` (own restaurant only) | Restaurant-scope override |
| timelogs | `PATCH /timelogs/:id/correct` | `OWNER, MANAGER` (own restaurant only) | Manual correction (§8.3, resolves review finding #4); requires `reason` |
| timelogs | `GET /timelogs/:id/history` | Same as read access to the `TimeLog` itself | `AuditLog` entries for that entity — company-visible, not platform-admin-only (§8.3) |
| companies | `GET /companies/:id/audit-log` | `OWNER` (company-wide), `MANAGER` (own restaurant(s) only) | Resolves review finding #6, plus the Manager-visibility gap flagged in a later review pass — manually filters `AuditLog` by `companyId`, and additionally by `restaurantId IN (their RestaurantManager rows)` for a `MANAGER` caller; `AuditLog` isn't in `TENANT_SCOPED_MODELS` (§4.1) since it must also serve nullable-`companyId` platform-level rows, so both filters are explicit in the controller, not automatic |
| companies | `POST /companies/:id/invites` | `OWNER` | Sends manager/co-owner invite email (§6.4, resolves review finding #8); rate-limited (§12) against mass-invite abuse |
| companies | `POST /invites/:token/accept` | none (token is the credential) | Creates `User` if needed + `CompanyMembership`/`RestaurantManager` (§6.4) |
| companies | `DELETE /companies/:id/members/:membershipId` | `OWNER` | Revokes a `CompanyMembership` (co-owner); resolves offboarding gap flagged in review, §6.5 |
| restaurants | `DELETE /restaurants/:id/managers/:userId` | `OWNER`, `MANAGER` (own restaurant only) | Revokes a `RestaurantManager` row; resolves offboarding gap flagged in review, §6.5 |
| platform-admin | `GET /platform/companies`, `POST /platform/companies/:id/suspend`, `POST /platform/companies/:id/reinstate` | `PLATFORM_ADMIN` | Cross-company; only module allowed to bypass tenant scoping (§4.1); `suspend`/`reinstate` toggle `Company.status` (§3, §4.1) — resolves the missing-reinstate/missing-field gap flagged in review, and matches the suspend/reinstate action `web-platform`'s `CompanyRow` already expected (`TDD/FRONTEND_TECHNICAL_DESIGN.md` §3.4) |
| audit-log | `GET /platform/audit-log` | `PLATFORM_ADMIN` | Paginated, filterable by `companyId`/`entityType`; cross-company view, distinct from the company-scoped one above |
| observability | `POST /client-errors` | none (unauthenticated by design — a frontend error can happen pre-login) | First-party logging-proxy for frontend errors (resolves `FRONTEND_TECHNICAL_DESIGN.md` §10's "Sentry vs. logging-proxy" open item, 2026-09-24); logs into the structured-log pipeline via `packages/logging` (§14), never writes to the DB; rate-limited (§12) |

All request/response DTOs live in `packages/types` and are re-exported through the OpenAPI-generated `packages/api-client` (FDD §9.1) — a controller method's parameter/return types must be the `packages/types` DTOs directly, not ad hoc inline types, so the generated client stays accurate. Request DTOs are `class-validator`-decorated; response DTOs are `class-transformer`-decorated; both carry `@nestjs/swagger`'s `@ApiProperty()` alongside — see §13 for the enforcement mechanism, which is what makes "the generated client stays accurate" true at runtime, not just at review time.

## 6. Auth & Session Design (implements FDD §7.1–§7.4)

**Access token (JWT, 15 min TTL) payload:**
```json
{ "sub": "<userId>", "companyId": "<companyId>", "role": "OWNER", "iat": ..., "exp": ... }
```
For `MANAGER`, `companyId` is still present (all their restaurants belong to one company) but authorization additionally checks `RestaurantManager` membership for the specific `:restaurantId` in the route — this check lives in `AuthorizationService`, not in the guard, per FDD §7.4.

**Refresh token:** opaque random 256-bit value, httpOnly + `Secure` + `SameSite=Strict` cookie, 30-day TTL. Only the SHA-256 hash is stored (`RefreshToken.tokenHash`) — the raw value never touches the database. Rotation-on-use: every `/auth/refresh` call issues a new refresh token and revokes the old one; reuse of a revoked token revokes the entire token family for that user (session-hijack containment) and forces re-login.

**Device token (kiosk, FDD §7.3):** long-lived JWT, `{ "deviceId": "...", "restaurantId": "...", "jti": "<currentTokenId>" }`, no expiry claim (kiosks are meant to stay enrolled indefinitely) — revocation is by `jti` lookup against `Device.currentTokenId`/`revokedAt`, not by JWT expiry. Every punch endpoint's guard verifies signature *and* does this DB lookup (FDD §7.3 step 4) — signature validity alone is not sufficient, since that's exactly the "client-computed hash nothing ever checks server-side" gap being closed.

**Password hashing:** bcrypt, cost factor 12. **PIN hashing (`Staff.pinHash`):** bcrypt, cost factor 8 — deliberately lower than password hashing because kiosk clock-in is a high-frequency, latency-sensitive operation (target p95 < 150ms per FDD §11's implicit UX bar) and a 4-digit PIN's search space doesn't justify cost-12 latency; brute-forcing is separately mitigated by the per-restaurant PIN-attempt rate limit (§12.3).

**Login/reset rate limiting (resolves gap flagged in review):** `POST /auth/login` and `POST /auth/forgot-password` are rate-limited per account (`throttle:login`, `throttle:password-reset`, §12), not just per-IP — given FDD §3's deliberate absence of MFA on Owner/Manager/Platform Admin accounts, which hold PII and payroll data, shipping cost-12 hashing with no attempt-rate mitigation at all would have left credential-stuffing and brute-force as an unmitigated path against exactly the accounts MFA would otherwise protect.

### 6.4 Manager/co-owner invite flow (resolves review finding #8)

`CompanyMembership` allowing multiple `OWNER`s and `RestaurantManager` existing as a join table both implied a way to grant that access to someone else; nothing in the API surface did until flagged in review. Only the **Company Owner** can send an invite (a Restaurant Manager cannot invite another Manager, even for their own restaurant — access-granting stays an Owner-level action, matching §7.4's fixed role set).

**Flow:**
1. `POST /companies/:id/invites` (`OWNER`) — body: `{ invitedEmail, role: 'OWNER' | 'MANAGER', restaurantId? }` (`restaurantId` required and only meaningful when `role='MANAGER'`). Creates an `Invite` row; only the SHA-256 hash of a random 256-bit token is stored (`Invite.tokenHash`), mirroring `RefreshToken`'s pattern (§6) — the raw token exists only in the emailed link. `expiresAt = now + 7 days`.
2. Emailed link carries the raw token: `POST /invites/:token/accept`, no auth required to call it, since the token itself is the credential.
   - If `invitedEmail` has no existing `User`: the accept request also carries a `password`, which creates the `User` (with `emailVerifiedAt` set immediately — receipt of the invite email is itself proof of ownership, so a separate verification step is redundant here) **and** the `CompanyMembership`/`RestaurantManager` row, in one transaction.
   - If `invitedEmail` already has a `User`: the accept request needs no password — it just attaches the `CompanyMembership`/`RestaurantManager` row to the existing account. The invitee logs in separately if they aren't already.
   - Either branch sets `Invite.consumedAt`; a second accept attempt on the same token fails (already consumed) rather than granting access twice.
3. `RestaurantManager`/`CompanyMembership` creation via this flow writes an `AuditLog` row — both models are added to §13.3's audited-model list alongside `Invite` itself, since granting access to a company or restaurant is exactly the kind of change that belongs in the company-visible audit log (§5's `GET /companies/:id/audit-log`), not just something a Platform Admin can see.

No rate limit on `/invites/:token/accept`: the token is a 256-bit random value (same entropy class as a refresh token), so brute-forcing it is not a practical attack — consistent with `RefreshToken` also having no dedicated rate-limit entry in §12. `POST /companies/:id/invites` (the *sending* side) does get one, though — flagged in review: nothing stopped an `OWNER` account (or a compromised one) from mass-sending invite emails. `throttle:invite:<companyId>` (§12) applies the same rigor already used for PIN attempts, enrollment redemption, and AI generation.

### 6.5 Revoking membership/manager access (resolves offboarding gap flagged in review)

§6.4 designed how to grant `CompanyMembership`/`RestaurantManager` access; nothing revoked it — a real gap, since "a manager leaves the business" is a day-one operational need, not a v2 feature.

- `DELETE /companies/:id/members/:membershipId` (`OWNER`) revokes a co-owner's `CompanyMembership`. An `OWNER` cannot revoke their own last remaining membership if they're the sole owner — `CompanyService` checks `count(CompanyMembership WHERE companyId) > 1` first and throws `LastOwnerCannotBeRemovedException` (409) otherwise, since a company with zero owners is an orphaned tenant nothing else in this design accounts for.
- `DELETE /restaurants/:id/managers/:userId` (`OWNER`, or `MANAGER` for their own restaurant) revokes a `RestaurantManager` row. A Manager can remove another Manager from a restaurant they both manage — this mirrors the existing `OWNER, MANAGER` guard already used on `POST /devices/enrollment-codes` and `PATCH /timelogs/:id/correct` (§5), not a new access-control shape.
- Neither endpoint deletes the underlying `User` — only the join row granting access to this company/restaurant. Both are added to §13.3's audited-model list (`CompanyMembership`, `RestaurantManager` were already there for creation via §6.4; the same models now cover deletion too).
- Revoking a `RestaurantManager` does **not** revoke any `Device` token or force-logout an active session for that user — their existing JWT (≤15 min TTL, §6) simply stops passing `AuthorizationService`'s `RestaurantManager` membership check on its next use, and their refresh token can be revoked separately if immediate session termination is required.

### 6.6 Email delivery — the `notifications` module (resolves gap flagged in review)

FDD §8.1 lists `notifications` as its own module but nothing elaborated it — email verification (`POST /auth/verify-email`), password reset (`POST /auth/forgot-password`/`reset-password`), and the invite email (§6.4) all depend on it existing before Phase 1 ships.

- **Provider:** AWS SES — consistent with the rest of the platform being AWS-native (`INFRASTRUCTURE_FDD.md` §2–§5), and avoids a second vendor relationship for something ECS/RDS/ElastiCache already sit next to. `NotificationsService` wraps the SES SDK; no other module calls SES directly — the same one-seam discipline as `FeatureFlagService`/`PaymentProviderAdapter`.
- **Templates (v1):** `email-verification`, `password-reset`, `invite` (§6.4) — versioned SES templates, rendered server-side with the minimum variables needed (a link + expiry), no user-supplied HTML.
- **Bounce/complaint handling:** SES event notifications (bounce, complaint) publish to an SNS topic; a `notifications` BullMQ processor consumes them and records an `EmailSuppression` row keyed by email address. `NotificationsService.send()` checks this table first and no-ops (logging, not throwing) against a suppressed address — this is what stops SES silently re-attempting delivery to a dead address and damaging the sending domain's reputation, rather than each caller needing to know about suppression.
- **Domain auth (SPF/DKIM/DMARC):** an `INFRASTRUCTURE_FDD.md`-side concern for the sending domain (see that document's §11 update) — called out here only so it isn't rediscovered mid-Phase-1 when the first verification email doesn't land.

### 6.7 Signup/login response payload: `user` + `memberships` are returned inline (resolves ambiguity flagged in qa re-verification, 2026-09-08)

*Revision note: `apps/api/test/auth.e2e-spec.ts` asserted `res.body.user` is `undefined`, with a comment claiming `AuthTokensResponseDto` "default-denies everything but tokens." That assertion predates this section and was never itself specified here or in frontend TDD §9 — this is the missing decision, made by product-owner.*

**Decision: `POST /auth/signup`, `POST /auth/login`, and `POST /auth/refresh` all return `user` and `memberships` inline on `AuthTokensResponseDto`, alongside the access token.** This is the current implementation (`apps/api/src/auth/dto/auth-tokens-response.dto.ts`) and it is correct — the test is stale, not the code.

**Rationale:**
- This is not a "hide vs. expose" question under the one-real-value principle (§1/FDD §1, §6) — `user`/`memberships` here are the caller's *own* record, not a divergent view of someone else's data, and returning them doesn't create a second, different version of anything.
- The frontend's route-guard pattern depends on this data being available synchronously off the login/signup response: `useRequireRole` (frontend TDD, used on every admin/platform page) and `RestaurantContext`'s documented direct read of `useAuthContext()` (frontend TDD §4.2 table, FDD §9.2's one exception) both assume `AuthContext` is hydrated the instant login/signup resolves. No `GET /auth/me`-equivalent endpoint exists in §5's API surface table, and building one now — plus a second round-trip and a loading state between "tokens received" and "role-gated route can render" — is exactly the kind of speculative infrastructure §8/§10 of `INFRASTRUCTURE_FDD.md` and BILLING_FDD §14 caution against building ahead of a real need: no concrete requirement is forcing a split between token issuance and identity hydration.
- `class-transformer`'s default-deny (§13.2) still governs *field-level* exposure within `UserResponseDto`/`CompanyMembershipResponseDto` (e.g. `passwordHash` stays excluded) — default-deny was never a reason to exclude the `user`/`memberships` *fields themselves* from `AuthTokensResponseDto`; that's a separate, unresolved question this section now settles.

**Action:** `apps/api/test/auth.e2e-spec.ts`'s "creates User + Company + CompanyMembership(OWNER) and never returns passwordHash" test needs its `res.body.user` assertion corrected to assert the *shape* of `user` (present, `passwordHash` absent) rather than asserting `user` is `undefined`. No backend or frontend code change follows from this decision — both already conform.

### 6.8 MFA for Owner/Manager/Platform Admin accounts (implements FDD §7.1)

*Revision note (2026-09-24): MFA, previously listed in FDD §3 as an explicit v2 deferral, is now in scope by product decision.*

New `UserMfa` model: `(userId, secretEncrypted, enabledAt (nullable — null until enrollment is confirmed), recoveryCodesHashed: string[], createdAt, updatedAt)`. TOTP (RFC 6238), not SMS — no new vendor dependency, works offline, standard authenticator-app UX.

**Enroll:** `POST /auth/mfa/enroll` (authenticated) generates a secret, returns a QR-code payload; the secret is stored encrypted but `enabledAt` stays null until confirmed. `POST /auth/mfa/verify` takes the first TOTP code, sets `enabledAt`, and returns a one-time batch of recovery codes (bcrypt-hashed at rest, same cost factor as passwords, §6) — shown to the user exactly once, same pattern as the invite-flow token (§6.4), since it's a secret that can't be re-displayed later.

**Disable:** `POST /auth/mfa/disable` requires re-authentication (current password **and** a valid TOTP or recovery code) — a bare toggle would let a hijacked, already-authenticated session strip its own second factor. This is the symmetric revoke path FDD §7.4's access-symmetry principle requires: enroll and disable are equally direct actions, neither harder to reach than the other for the legitimate account holder.

**Login:** once `enabledAt` is set, `POST /auth/login` returns a short-lived `mfaChallengeToken` instead of access/refresh tokens; `POST /auth/mfa/challenge` (body: `mfaChallengeToken` + TOTP code or recovery code) completes login. A consumed recovery code is single-use (marked consumed, same shape as `Invite.consumedAt`/`DeviceEnrollmentCode.consumedAt`) — enforced via the same optimistic conditional update (`WHERE consumedAt IS NULL`, zero rows affected → reject) TDD §9 uses for `DeviceEnrollmentCode` redemption, so two concurrent presentations of the same recovery code can't both succeed.

**Rate limiting (§12):** `POST /auth/mfa/challenge`, `POST /auth/mfa/verify`, and `POST /auth/mfa/disable` are all rate-limited (`throttle:mfa-challenge:<userId>`, `throttle:mfa-verify:<userId>`, `throttle:mfa-disable:<userId>`, §12) — a TOTP/recovery code is a much smaller guessable space than a password. `mfa-challenge` is scoped by the challenge token's *resolved* `userId`, not the token value itself, since `login()` mints a fresh token on every successful password login and scoping by the token would make the limit trivially bypassable by re-calling `POST /auth/login`.

**Audit:** enroll, verify, disable, and recovery-code consumption all write `AuditLog` rows (`entityType: 'UserMfa'`, added to §13.3's audited-model list) — MFA state changes on an account are exactly the kind of security-relevant change this project's audit discipline already covers for `CompanyMembership`/`RestaurantManager` grants (§6.4/§6.5).

No change to `PLATFORM_ADMIN`/`OWNER`/`MANAGER` role semantics (§7.4) — MFA is a session-establishment concern layered under FDD §7.1, orthogonal to RBAC.

## 7. Feature Flags & Plan-Gated Limits (implements FDD §5; extends BILLING_FDD §8)

*Revision note: the original version of this section resolved `isEnabled()` as `override?.enabled ?? feature.defaultEnabled`, never consulting the active `Plan`. That meant plan tier gated nothing — flagged in review and fixed below (§7.1–§7.4), along with the related gaps that a company's restaurant/staff limits (BILLING_FDD §3) had no enforcement path (§7.3), and that `POST /auth/signup` never created a `Subscription` (§7.4).*

### 7.1 The cross-module boundary, and why a raw Prisma join is the wrong fix

BILLING_FDD §8 requires the resolution order `CompanyFeatureFlag` override → active `Plan.featureKeys` → catalog default. `Plan`/`Subscription` are owned by the `billing` module (BILLING_FDD §9); `Feature`/`CompanyFeatureFlag` are owned by `feature-flags`. Two constraints shape the fix:

1. `feature-flags` ships in core Phase 1; `billing` doesn't exist until Phase B0 (FDD §13, sequenced after core Phase 1). `feature-flags` must be buildable and testable before `billing` exists at all.
2. Even once both exist, `feature-flags` querying `Subscription`/`Plan` tables directly would make it silently depend on `billing`'s schema without that dependency being visible anywhere — the same kind of implicit coupling that let the original override-only resolution ship unnoticed.

**Fix:** `feature-flags` defines an interface it owns, not a query against tables it doesn't:

```typescript
// apps/api/src/feature-flags/plan-context.resolver.ts
export interface PlanLimits {
  maxRestaurants?: number;
  maxStaffPerRestaurant?: number;
}
export interface PlanContext {
  hasActivePlan: boolean; // false only pre-billing or if a company somehow resolves to no plan at all
  featureKeys: string[];  // meaningful only when hasActivePlan is true — an active plan with [] genuinely grants nothing
  limits: PlanLimits;
}
export interface PlanContextResolver {
  getActivePlanContext(companyId: string): Promise<PlanContext>;
}
export const PLAN_CONTEXT_RESOLVER = Symbol('PLAN_CONTEXT_RESOLVER');

// Registered by FeatureFlagsModule for core Phases 1–7, before billing exists:
export class NoopPlanContextResolver implements PlanContextResolver {
  async getActivePlanContext(): Promise<PlanContext> {
    return { hasActivePlan: false, featureKeys: [], limits: {} }; // no plan at all — safe pre-billing default
  }
}
```

Once `billing` ships (Phase B0), it exports the real implementation under the same `PLAN_CONTEXT_RESOLVER` token; `AppModule` wires whichever provider is registered. `feature-flags` never imports `billing` — `billing` satisfies `feature-flags`'s interface, one direction only. This is also what makes limit enforcement (§7.3) and flag resolution (§7.2) share one source of truth instead of two independently-written lookups — two call sites computing "effective plan" two different ways is how the original bug happened.

**`hasActivePlan` exists specifically to avoid re-introducing the same class of bug it just fixed:** an active `FREE` plan with `featureKeys: []` and "no plan resolved at all" both produce an empty array, but they mean opposite things — the former is a deliberate restriction, the latter is an absence of one. Collapsing them (i.e. branching only on `featureKeys.length > 0`) would make any `Feature.defaultEnabled = true` silently override the empty-but-real `FREE` plan's restriction the moment `billing` ships. `hasActivePlan` makes that branch explicit instead of inferred from array length.

### 7.2 FeatureFlagService (corrected)

```typescript
// apps/api/src/feature-flags/feature-flag.service.ts
@Injectable()
export class FeatureFlagService {
  constructor(
    private prisma: PrismaService,
    private redis: Redis,
    @Inject(PLAN_CONTEXT_RESOLVER) private planContext: PlanContextResolver,
  ) {}

  async isEnabled(companyId: string, key: string): Promise<boolean> {
    const cacheKey = `flags:${companyId}:${key}`;
    const cached = await this.redis.get(cacheKey);
    if (cached !== null) return cached === '1';

    const [feature, override, plan] = await Promise.all([
      this.prisma.feature.findUniqueOrThrow({ where: { key } }),
      this.prisma.companyFeatureFlag.findUnique({ where: { companyId_featureKey: { companyId, featureKey: key } } }),
      this.planContext.getActivePlanContext(companyId),
    ]);
    // Resolution order per BILLING_FDD §8: override wins outright; otherwise, IF there's an
    // active plan, its featureKeys decide (even if that list is empty — that's a real
    // restriction, not an absence of one, see the hasActivePlan note above §7.2); only fall
    // back to the catalog default when there's no active plan context at all.
    const enabled = override?.enabled
      ?? (plan.hasActivePlan ? plan.featureKeys.includes(key) : feature.defaultEnabled);
    await this.redis.set(cacheKey, enabled ? '1' : '0', 'EX', 300);
    return enabled;
  }

  async setOverride(companyId: string, key: string, enabled: boolean, updatedByUserId: string) {
    await this.prisma.companyFeatureFlag.upsert({
      where: { companyId_featureKey: { companyId, featureKey: key } },
      create: { companyId, featureKey: key, enabled, updatedByUserId },
      update: { enabled, updatedByUserId },
    });
    await this.redis.del(`flags:${companyId}:${key}`); // invalidate — next read repopulates
  }
}
```

`@RequiresFeature('AI_SCHEDULING')` is unchanged (decorator + `FeatureFlagGuard` calling `isEnabled`). The 5-minute cache TTL reasoning is unchanged; `setOverride` and (once `billing` exists) a plan-change handler both explicitly `del` the key on write, so a deliberate change is visible within one round-trip rather than up to 5 minutes late.

### 7.3 Plan-gated limits (resolves review finding #3)

`RestaurantService.create()` and `StaffService.create()` each call the same `PlanContextResolver.getActivePlanContext(companyId)` before writing, count existing rows (`prisma.restaurant.count({ where: { companyId } })` / `prisma.staff.count({ where: { restaurantId } })`), and throw `PlanLimitExceededException` — mapped to **HTTP 402**, not 403, since this is a billing condition, not an authorization one — if the count is at or over `limits.maxRestaurants`/`limits.maxStaffPerRestaurant`. Pre-billing, `NoopPlanContextResolver` returns `limits: {}`, so every check is skipped (`undefined` limit = unlimited): no limits are enforced until `billing` actually defines them, which is correct — there's nothing to protect before there's a paid tier to protect it from.

### 7.4 Signup → initial Subscription (resolves review finding #2)

`POST /auth/signup` does **not** call into `billing` directly — `auth` has no dependency on `billing`, matching the one-directional rule in §7.1. `AuthService.signup()` instead emits a `CompanyCreatedEvent { companyId, ownerUserId, requestedPlanKey? }` (Nest `EventEmitter2`) after its transaction commits. Pre-billing (core Phases 1–7), this event has no listener — a harmless no-op, and new companies simply have no `Subscription` row, which `NoopPlanContextResolver` already treats as "no plan-driven features, no limits" — a consistent state, not a broken one. Once `billing` ships (Phase B0), it registers a listener that creates the initial `Subscription` against the plan resolved from `requestedPlanKey`, or `FREE` if omitted — this is the concrete mechanism behind BILLING_FDD §7's "Signup: Company created → Subscription created" line; it happens via this event, not inline in the signup transaction.

*Revision note (product-owner, 2026-09-09, resolves TODO.md Phase B0's flagged tension): `status`/`trialEndsAt` are **not** unconditionally `TRIALING`/`now + plan.trialDays` — they branch on the resolved plan's `trialDays`, per BILLING_FDD §3/§7. `trialDays > 0` (any paid tier, requested explicitly) → `status=TRIALING`, `trialEndsAt = now + plan.trialDays`. `trialDays = 0` (FREE, always — this is what a no-`requestedPlanKey` signup resolves to) → `status=ACTIVE`, `trialEndsAt = null`. A `TRIALING` subscription whose trial window is already closed at creation is a false status, not a harmless default — see BILLING_FDD §7 for the full rationale. The event-based (async, post-commit) creation mechanism itself was already correctly decided here and is unchanged by this note.*

*Revision note (product-owner, 2026-09-14, resolves a second flagged tension in Phase B0: the listener above must write a `Subscription` row, but `Prisma.Subscription.provider`/`providerCustomerId`/`providerSubscriptionId` are schema-required NOT NULL, and neither signup branch performs a real provider interaction — see BILLING_FDD §7's matching revision note for the full rationale):* `provider` is populated from `Company.paymentProvider` (BILLING_FDD §5) — that value is genuinely known at signup, so it's written for real, not defaulted. `providerCustomerId` and `providerSubscriptionId` are **not** populated at signup for either branch — `prisma/schema.prisma`'s `Subscription` model needs `providerCustomerId String` and `providerSubscriptionId String` changed to `String?` (a schema migration explicitly called out per this doc's hand-edited-partial-unique-index convention on this same model) so the listener can leave both `null` rather than inventing a placeholder. They're populated later, for real, at the point each actually has a real value: `providerCustomerId` when `PaymentProviderAdapter.createCustomer` is actually invoked (first checkout/payment-method-collection reach, not at signup); `providerSubscriptionId` only by a `SUBSCRIPTION_CREATED` webhook confirming a real provider-side object. Any code path that calls `adapter.cancelSubscription`/`adapter.changePlan` (both take `providerSubscriptionId`) must treat a `null` value as "no real provider subscription exists yet" and fail closed rather than forward `null`/a placeholder to the adapter — a FREE or not-yet-checked-out company upgrades via `createCheckoutSession`, never via `changePlan`.*

## 8. Payroll Adjustment Engine (implements FDD §6)

### 8.1 Automatic computation at clock-out

Runs once, at clock-out, inside `TimeLogService.clockOut()`. Order of operations matters — grace period is evaluated before rounding, and auto-deduct is applied to the post-rounding total:

```typescript
// apps/api/src/timelogs/payroll-adjustment.calculator.ts
interface AdjustmentInputs {
  clockInAt: Date;
  clockOutAt: Date;
  breaks: { breakStartAt: Date; breakEndAt: Date | null }[]; // *Revision note (2026-09-24): replaces
  // the single breakStartAt/breakEndAt pair now that "multiple breaks per shift" is in scope (FDD §3) —
  // see the child Break entity in §3's schema.
  policy: PayrollAdjustmentPolicy; // resolved via lookup order, §8.1 below
}

export function computePaidMinutes(input: AdjustmentInputs): { breakMinutes: number; paidMinutes: number } {
  const rawWorkedMs = input.clockOutAt.getTime() - input.clockInAt.getTime();
  let rawMinutes = Math.floor(rawWorkedMs / 60_000);

  // 1. Grace period only affects NEAREST. UP always rounds up to the next increment and DOWN
  //    always rounds down to the previous one — neither has an ambiguous boundary to bias, so
  //    gracePeriodMinutes is unused for both. For NEAREST, gracePeriodMinutes widens the zone
  //    that snaps to each boundary: a remainder within graceMinutes of the ceiling snaps UP, a
  //    remainder within graceMinutes of the floor snaps DOWN, and anything left over falls back
  //    to whichever boundary is numerically closer (the raw midpoint). Concretely: a clock-out
  //    at minute 58 with a 15-min increment (floor=45, ceil=60) has remainder=13; with NEAREST
  //    and a 5-min grace period, 13 >= (15-5)=10, so it snaps UP to 60 — grace pulled it to the
  //    ceiling even though 13 is past the raw midpoint (7.5). With gracePeriodMinutes=0 (no
  //    grace), the same input falls back to plain nearest: 13 > 7.5, so it's still 60 either way;
  //    grace only changes the outcome when it moves a remainder across the midpoint into a
  //    boundary's snap zone.
  let adjustedMinutes = rawMinutes;
  if (input.policy.roundingIncrementMinutes > 0) {
    adjustedMinutes = applyRounding(
      rawMinutes,
      input.policy.roundingIncrementMinutes,
      input.policy.roundingDirection,
      input.policy.gracePeriodMinutes,
    );
  }

  // 2. Explicit break minutes always count first. *Revision note (2026-09-24): "Multiple breaks per
  //    shift," previously out of scope (FDD §3), is now in scope by product decision — input.breaks
  //    replaces the single breakStartAt/breakEndAt pair; this sums every closed Break row instead of
  //    deriving from one pair. The "explicit break always counts first, auto-deduct is a
  //    no-explicit-break fallback" rule below is otherwise unchanged.
  let breakMinutes = 0;
  for (const b of input.breaks) {
    if (b.breakStartAt && b.breakEndAt) {
      breakMinutes += Math.floor((b.breakEndAt.getTime() - b.breakStartAt.getTime()) / 60_000);
    }
  }

  // 3. Auto-deduct: only fires if no explicit break was taken AND the shift exceeds the threshold —
  //    it is a fallback for staff who forgot to punch a break, never a stacking addition on top of
  //    a real break.
  if (
    breakMinutes === 0 &&
    input.policy.autoDeductBreakThresholdMinutes != null &&
    adjustedMinutes > input.policy.autoDeductBreakThresholdMinutes
  ) {
    breakMinutes = input.policy.autoDeductBreakMinutes;
  }

  let paidMinutes = Math.max(0, adjustedMinutes - breakMinutes);

  // 4. *Revision note (2026-09-24): jurisdiction-specific overtime/meal-break rules, previously out
  //    of scope (FDD §3, §6), are now in scope by product decision, layered as an ordered step after
  //    rounding/grace/auto-deduct above — never replacing them. If input.policy.jurisdictionRule is
  //    set, applyJurisdictionRule evaluates the daily-OT threshold and meal-break timing requirement
  //    against paidMinutes and input.breaks, and may adjust paidMinutes (e.g. daily-OT recompute) or
  //    flag a meal-break-timing violation for manager visibility (never a silent alteration — same
  //    §1/§6 "one real value, never hidden" discipline as every other step here). Absent a
  //    jurisdictionRule, this step is a no-op and behavior is identical to pre-revision.
  if (input.policy.jurisdictionRule) {
    paidMinutes = applyJurisdictionRule(paidMinutes, input.breaks, input.policy.jurisdictionRule);
  }

  return { breakMinutes, paidMinutes };
}

function applyRounding(minutes: number, increment: number, direction: RoundingDirection, graceMinutes: number): number {
  const remainder = minutes % increment;
  if (remainder === 0) return minutes;
  const floor = minutes - remainder;
  const ceil = floor + increment;
  switch (direction) {
    case 'UP': return ceil;
    case 'DOWN': return floor;
    case 'NEAREST':
    default:
      // grace period biases toward the closer boundary by treating "within grace of ceil" as ceil
      return remainder >= increment - graceMinutes ? ceil : (remainder <= graceMinutes ? floor : (remainder < increment / 2 ? floor : ceil));
  }
}
```

### 8.2 Policy resolution order

```typescript
async function resolvePolicy(restaurantId: string, companyId: string, prisma: PrismaService): Promise<PayrollAdjustmentPolicy | null> {
  const restaurantPolicy = await prisma.payrollAdjustmentPolicy.findUnique({ where: { restaurantId } });
  if (restaurantPolicy) return restaurantPolicy; // Restaurant overrides entirely, not merged (FDD §6)
  const companyPolicy = await prisma.payrollAdjustmentPolicy.findUnique({ where: { companyId, scope: 'COMPANY' } });
  return companyPolicy ?? null; // null → "no adjustment": paidMinutes = raw worked minutes, breakMinutes from explicit punches only
}
```

The resolved policy (all fields, plus which scope/id produced it) is what gets stored verbatim in `TimeLog.adjustmentPolicySnapshot` — not a reference to the policy row, since the policy row is mutable and the snapshot must survive later edits (FDD §6's traceability requirement).

*Revision note (2026-09-24): jurisdiction-specific overtime/meal-break rules, previously out of scope (FDD §3, §6), are now in scope by product decision. `PayrollAdjustmentPolicy` gains an optional `jurisdictionRule: Json?` field (daily-OT threshold in minutes, meal-break-timing requirement) — `resolvePolicy` above is otherwise unchanged; the field simply travels along with whichever policy (restaurant or company scope) resolves, and `computePaidMinutes` (§8.1) applies it as the final step when present. This depends on "multiple breaks per shift" (also now in scope) having landed first, since meal-break timing evaluation needs real per-break windows, not a single pair.*

### 8.3 Manual correction (resolves review finding #4)

The legacy app's `TimeLogsEditor` — a manager fixing a missed clock-out or a wrong break punch — had no successor anywhere in this design until flagged in review. `clockInAt`/`clockOutAt`/breaks as originally recorded are **never overwritten silently**: `PATCH /timelogs/:id/correct` (role `OWNER`, or `MANAGER` for their own restaurant) takes corrected values plus a required `reason: string`, re-runs §8.1's `computePaidMinutes` against the corrected times, and writes the new `breakMinutes`/`paidMinutes`/`adjustmentPolicySnapshot` — but the pre-correction values are captured in the `AuditLog` row's `metadata` (`{ before: {...}, after: {...}, reason }`), not discarded. `TimeLog` is added to §13's audited-model list specifically for this. `GET /timelogs/:id/history` (any role that can already read the `TimeLog` itself) returns its `AuditLog` entries filtered by `entityType='TimeLog', entityId`, so a correction is visible to the same audience that can see the value it changed — the same "visible, not hidden" principle FDD §6 established for payroll policy, applied to corrections.

`correct()` must also clear `autoClosedAt` whenever the correction supplies `clockOutAt` (`dto.clockOutAt !== undefined`) — see §8.4's revision note for why this is a live-flag field, not a permanent historical marker, and why the trigger is specifically "did this correction touch `clockOutAt`," not "was any field corrected."

*Revision note (2026-09-24): payroll period locking, previously out of scope (FDD §3), is now in scope by product decision. `PATCH /timelogs/:id/correct` now first resolves whether a `PayrollPeriod` (new entity, §3's schema) covering the `TimeLog`'s `clockInAt` exists and is `LOCKED` for that restaurant; if so, the correction is **refused** (409 Conflict, `PayrollPeriodLockedException`) — never silently applied — same fail-closed default as TDD §4.1. There is an explicit reopen workflow: `POST /payroll-periods/:id/reopen` (role `OWNER` only) sets `status = OPEN`, `reopenedAt`, `reopenedByUserId`, is itself an audited action (`AuditLog`, `entityType: 'PayrollPeriod'`, `action: 'payroll_period.reopened'`), and only then does a correction against `TimeLog`s in that period succeed. Locking (`POST /payroll-periods/:id/lock` or an implicit lock triggered by the existing §18 CSV export flow — exact trigger left to backend-engineer's implementation, consistent with this decision) is symmetric: whichever action can lock must have a corresponding, equally-direct unlock/reopen path (FDD §7.4's access-symmetry principle, applied here to period state rather than membership).*

*Revision note (2026-09-24): C4 ("Multiple breaks per shift," FDD §4.2) replaced `TimeLog.breakStartAt`/`breakEndAt` with a child `Break` entity, and the implementing engineer correctly did not guess at how `correct()`'s DTO should represent break edits under the new shape — shipping `clockInAt`/`clockOutAt`-only support as a safe interim instead. That interim is now resolved, not deferred: §8.4's own 2026-09-09 revision note already establishes that a correction "that touches only `breakStartAt`/`breakEndAt`" is a real, expected case (it's the whole reason that note carves out a "did this correction touch `clockOutAt`" trigger distinct from "was any field corrected"). Break-time correction was already load-bearing design intent before C4, not a new feature being requested now, so this is a direct application of FDD §1/§6's "one real value per record, never hidden" — a wrong break punch is exactly the kind of raw-value error §8.3's opening paragraph says must be correctable, on the same terms as `clockInAt`/`clockOutAt`. **Decision:** `CorrectTimeLogRequestDto` gains an optional `breaks?: { breakStartAt: string; breakEndAt?: string }[]`. When present, it is a **full replacement** of the `TimeLog`'s `Break` rows (existing `Break` rows for that `TimeLog` are deleted and replaced with the supplied set inside the same transaction as the recomputation) — not a per-`Break`-id patch. Full replacement matches how `clockInAt`/`clockOutAt` already work in this endpoint (the corrected value replaces the prior one; the caller isn't diffing fields), and a per-id edit contract (add/update/delete semantics keyed on `Break.id`) is exactly the kind of extra machinery INFRASTRUCTURE_FDD §8/§10's "don't build speculative infrastructure ahead of real need" principle argues against absent a concrete case requiring it. `correct()` re-runs §8.1's `computePaidMinutes` against the resulting `Break` set regardless of which fields were supplied, same as today. The `autoClosedAt`-clearing trigger is unchanged: a correction supplying `breaks` but not `clockOutAt` does **not** clear `autoClosedAt`, per §8.4's existing rule. The pre-write `AuditLog.metadata.before` capture (§13) already snapshots the full row and must now also snapshot the prior `Break` rows for that `TimeLog`, so a break correction is fully recoverable, not just "something changed."*

### 8.4 Abandoned shift handling (resolves review finding #5)

Nothing previously computed `paidMinutes` for a staff member who clocked in and never clocked out (forgot, phone died, walked out) — `TimeLog.clockOutAt` stayed `null` indefinitely, which both silently blocks any payroll report that assumes every clock-in eventually resolves, and hides a real operational problem from the manager who'd want to know. Two independent BullMQ repeatable jobs (queue `timelog-housekeeping`, alongside §11's draft-shift cleanup):

- **Alert scan (every 5 min):** finds open `TimeLog`s (`clockOutAt IS NULL`) where either (a) a `Shift` row for that `staffId`/`restaurantId` whose `endTime` overlaps the clock-in has passed by more than 1 hour, or (b) there's no matching `Shift` at all and `clockInAt` is more than 12 hours in the past. Matching a `TimeLog` to a `Shift` is a best-effort lookup by `staffId` + `restaurantId` + time overlap — `TimeLog` has no FK to `Shift` today, so this is a first-pass heuristic, not a guaranteed match; confirm with product before Phase 5 ships. For each match not yet alerted (`abandonedAlertSentAt IS NULL`), emits `timelog.abandoned_alert` on the real-time gateway (§10) to `restaurant:<restaurantId>` and sets `abandonedAlertSentAt`, so it fires exactly once per `TimeLog`.
- **Safety-net auto-close (hourly):** finds open `TimeLog`s where `clockInAt` is more than 16 hours in the past (a hard cap, independent of scheduling) and sets `clockOutAt = clockInAt + 16h`, runs §8.1's `computePaidMinutes` against that synthetic end time, and sets `autoClosedAt`. This bounds payroll exposure and unblocks reports — it is explicitly **not** a guess at the real value; a manager is expected to use §8.3's correction flow once they know the actual clock-out time, and `autoClosedAt` being non-null is exactly the signal (surfaced in `web-admin`'s time-log list) that a row still needs that correction.

Both jobs write to `AuditLog` (`action: 'timelog.abandoned_alert'` / `'timelog.auto_closed'`) since `TimeLog` is already an audited model (§13.3) — an auto-close is exactly the kind of system-initiated change to a payroll-relevant value that must be as visible as a manual correction.

*Revision note (product-owner, 2026-09-09): backend-engineer flagged, while implementing Phase 6's Reporting dashboard `pendingCorrectionCount` counter, that `TimeLogsService.correct()` (Phase 5, already shipped) never clears `autoClosedAt` — a manager can fully correct an auto-closed row's `clockOutAt` and the row still reads as "needs correction" forever. Two readings were possible: `autoClosedAt` as a permanent historical marker ("this log was originally auto-closed," never cleared — in which case the Reporting counter's name/definition would be what's wrong), or `autoClosedAt` as a live "still needs manager attention" flag (in which case `correct()` has a real bug). This paragraph's own original wording settles it: `autoClosedAt` being non-null is described as "exactly the signal ... that a row still needs that correction" — that is a live-flag definition, not a historical one, and it is reinforced by TODO.md's Phase 5 frontend task calling the banner behavior "unresolved operational problem" (a persistent banner for an *unresolved* problem implies it stops once resolved). Decision: `autoClosedAt` is a live flag. `TimeLogsService.correct()` has the real bug — it must set `autoClosedAt: null` whenever the correction supplies `clockOutAt` (`dto.clockOutAt !== undefined`), whether that's a real corrected clock-out time or `null` to reopen the shift; either case means the manager has directly addressed the field the safety-net job wrote, so the "still needs correction" signal is resolved. A correction that touches only `breakStartAt`/`breakEndAt` and leaves `clockOutAt` untouched does **not** clear `autoClosedAt` — the synthetic 16h clock-out the safety-net job wrote is still standing, uncorrected, regardless of what else changed on the row. This is the same "one real value, never a guessed one left standing" discipline as §1/§6: once the real `clockOutAt` is in, the system-authored placeholder that flagged its absence has no further reason to persist. The Phase 6 Reporting dashboard's `pendingCorrectionCount` counter (§18, count of `autoClosedAt IS NOT NULL`) needs no change — its definition was correct all along; it was only ever wrong in practice because `correct()` didn't clear the field the count is keyed on. Fix belongs in `apps/api/src/timelogs/timelogs.service.ts`'s `correct()`, both branches (the `clockOutAt === null` reopen branch and the recompute branch), not in the Reporting module.*

### 8.5 Weekly hour cap enforcement (resolves gap flagged in review)

FDD §4.2 defines `Staff.weeklyHourCap` but nothing previously computed against it. Consistent with §1's "one real value, never hidden" principle and §8.4's alert-not-block pattern for abandoned shifts, a cap breach is a **visibility signal, not a block on the clock**: real work is always recorded and paid per §8.1's normal computation — a hard block on clock-in would suppress the real record of hours actually worked, which is exactly the class of behavior FDD §1/§6 already rejected for a different mechanism.

**Week boundary:** the restaurant-local week starts Monday 00:00 in `Restaurant.timezone` (already on the `Restaurant` model, §3) — the common labor-week convention, fixed explicitly here since nothing else in the FDD/TDD defined it and both this check and any future overtime work depend on a stable definition.

```typescript
// apps/api/src/timelogs/weekly-hour-cap.service.ts
@Injectable()
export class WeeklyHourCapService {
  constructor(private prisma: PrismaService) {}

  // Sums paidMinutes across closed TimeLogs for this staff member within the current
  // restaurant-local week (Monday 00:00 → now); excludes the TimeLog currently being closed.
  async getWeekToDatePaidMinutes(staffId: string, restaurantTimezone: string, excludeTimeLogId: string): Promise<number> {
    const weekStart = startOfWeekInTimezone(new Date(), restaurantTimezone); // Monday 00:00, restaurant-local
    const rows = await this.prisma.timeLog.aggregate({
      where: { staffId, clockInAt: { gte: weekStart }, id: { not: excludeTimeLogId }, isDeleted: false },
      _sum: { paidMinutes: true },
    });
    return rows._sum.paidMinutes ?? 0;
  }
}
```

**At clock-out** (`TimeLogService.clockOut()`, same transaction as §8.1's computation): if `Staff.weeklyHourCap` is set and `weekToDateMinutes + thisShiftsPaidMinutes` meets or exceeds the cap, emit `timelog.weekly_cap_alert` on the real-time gateway (§10) to `restaurant:<restaurantId>` and write an `AuditLog` row (`action: 'timelog.weekly_cap_alert'`) — same "fires visibly, never silently" treatment as §8.4's abandoned-shift alert, and no separate re-fire guard is needed since clock-out (unlike the abandoned-shift scan) only ever runs once per `TimeLog`.

**In `schedules-ai` (FDD §8.5, TDD §11):** the AI schedule processor reads `Staff.weeklyHourCap` directly (no need to pass it through `AiScheduleJobData`, since the processor already loads each `Staff` row) and passes it to Gemini as a soft constraint alongside `constraints.targetHoursPerStaff` — the model is asked not to schedule a staff member past their cap, but since a manager reviews every batch before publish (§11), this is advisory to the generator, not a second hard-block mechanism to maintain against manual scheduling.

## 9. Device Trust & Kiosk Flow (implements FDD §7.3)

```
Manager (web-admin)                Kiosk (web-kiosk)              API
      │  POST /devices/enrollment-codes    │                       │
      │──────────────────────────────────────────────────────────▶│
      │◀───────────────────────────────── { code: "483920" } ──────│
      │  (display code on manager's screen for staff to type)      │
      │                                     │                       │
      │                                     │  POST /devices/redeem │
      │                                     │  { code: "483920" }   │
      │                                     │──────────────────────▶│
      │                                     │   validates code unconsumed & unexpired
      │                                     │   creates Device row, mints device JWT
      │                                     │◀── { deviceToken } ───│
      │                                     │  stores in localStorage
      │                                     │                       │
      │                                     │  POST /staff/:id/clock-in
      │                                     │  Authorization: Bearer <deviceToken>
      │                                     │──────────────────────▶│
      │                                     │   verify signature + Device.currentTokenId match + !revokedAt
      │                                     │◀── 201 TimeLog created │
```

`DeviceEnrollmentCode` consumption and `Device` creation happen in one Prisma transaction — a code can be redeemed by exactly one concurrent request (`consumedAt` set with an optimistic check: `UPDATE ... WHERE consumedAt IS NULL`, zero rows affected → 409 to the second concurrent redeemer). Re-enrollment (replacing a lost/reset kiosk) issues a new `currentTokenId` and invalidates the old one atomically — there is deliberately no way for two live tokens to be valid for one `Device` row at once.

*Revision note (product-owner, 2026-09-08): reviewer flagged that `apps/web-kiosk/src/hooks/useTimeTracking.ts` handles a `clock-in` 409 (`ALREADY_CLOCKED_IN`, two devices racing to clock the same staff member in) by asserting `status = 'CLOCKED_IN'` locally without checking what actually happened — the real state could be `ON_BREAK` if a break-start from the other device landed between the race and the 409 response. That's a guess presented as fact, which is exactly what §8.4's abandoned-shift auto-close deliberately refuses to do ("explicitly not a guess at the real value") and what FDD §1/§6's "one real value per record, never hidden" principle rules out generally — a guessed status is a second, unverified version of the same underlying `TimeLog`/break state the server already has a real answer for.*

*Considered and rejected: (b) drop the guess but don't build anything new — surface an explicit "state unknown, ask your manager" recovery message instead of asserting a status. This satisfies "don't guess" but stops there when a cheap real fix is available: the server already knows the true status from data the punch endpoints already write, and exposing it costs one read-only endpoint reusing the exact device/tenant guard the four punch endpoints already have. Treating this as new speculative infrastructure (INFRASTRUCTURE_FDD §8/§10's "don't build ahead of real need") would be the wrong precedent to reach for here — that principle guards against provisioning capability nobody's asked for yet; this is a concrete, already-occurring correctness gap in shipped code, not a hypothetical.*

*Decision: (a) — add `GET /staff/:id/current-status` (see §5's API surface table) and have the 409 handler call it to resync verified state before updating kiosk UI, rather than asserting a guess. If that resync call itself fails (e.g. a network error, not the punch race itself), the kiosk falls back to the "state unknown — ask your manager" message from option (b) rather than guessing at that point either — the fallback is for "the server is unreachable," not the normal path. This mirrors §8.4's pattern generally: don't invent a value you can't verify; where a real value is knowable, go get it; where it genuinely isn't, say so explicitly instead of asserting something. See frontend TDD §10 for the `useTimeTracking` implementation contract.*

## 10. Real-Time Gateway Design (implements FDD §8.4)

One `WebSocketGateway` namespace (`/realtime`), rooms named `restaurant:<restaurantId>`. Clients join on connect using their JWT/device-token's `restaurantId` claim (admin users with multi-restaurant access join one room per restaurant they're currently viewing, tracked client-side).

| Event | Emitted when | Payload |
|---|---|---|
| `staff.updated` | Staff CRUD in that restaurant | `{ staffId, restaurantId }` (client refetches — thin payload, not the full entity, to avoid the event itself leaking data past a stale authz check) |
| `shift.published` | AI-generated batch published, or manual shift created/edited | `{ restaurantId, shiftIds: string[] }` |
| `timelog.updated` | Clock-in/out/break event | `{ restaurantId, staffId, timeLogId }` |
| `timelog.abandoned_alert` | §8.4 alert scan flags an open `TimeLog` past threshold | `{ restaurantId, staffId, timeLogId }` |
| `timelog.weekly_cap_alert` | §8.5 clock-out pushes a staff member's week-to-date paid minutes to/past `weeklyHourCap` | `{ restaurantId, staffId, timeLogId }` |
| `device.revoked` | Device revoked | `{ restaurantId, deviceId }` — kiosk listens for its own `deviceId` to force a re-enrollment prompt |
| `schedule.ai_job.completed` | AI job processor finishes on a **success** path (draft batch created, or an early-return no-op: restaurant deleted, no staff, no valid AI suggestions) | `{ restaurantId, jobId, shiftCount }` |
| `schedule.ai_job.failed` | BullMQ exhausts its 3 retry attempts (§11) on the AI job — the job is permanently dead, not just mid-retry | `{ restaurantId, jobId }` |

*Revision note (2026-09-09, product-owner): §11 originally documented `schedule.ai_job.completed` as firing "when the BullMQ job for that restaurant finishes," which read as covering both success and terminal failure. It didn't — the processor's own success-path early-returns fire it, but a permanently-failed job (Gemini throws, retries exhausted) never reaches any emit call, so the admin UI's "generating…" state, which the processor's own comment says is waiting on this event, hangs with no WS signal on that path. Decided: split into two distinct, thin-payload events rather than overload `completed` with a status field. Reasons, tied to this doc's own precedent: (1) every other gateway event in this table names one specific state transition (`device.revoked`, `timelog.abandoned_alert`, etc.) rather than a generic "job state changed" event with a discriminant — a status field on `completed` breaks that one-event-one-transition convention and creates a silent-failure trap for any consumer that forgets to check the field, which is the same shape of risk this codebase's fail-closed principle (§4.1) exists to rule out elsewhere. (2) No `GET .../ai-generate/:jobId` polling endpoint exists in §5's API surface, and building one now to cover a failure path the gateway can signal directly would be exactly the speculative-infrastructure-ahead-of-need this project's docs consistently reject (INFRASTRUCTURE_FDD §8/§10) — the WS gateway already exists and is the right layer for both outcomes. `schedule.ai_job.failed` carries no failure reason (consistent with every other event's "something changed, go refetch" contract, §10 below) — a manager who wants the reason checks server logs/observability (§14), not the WS payload. Handing back to backend-engineer: add an `onFailed`/queue-events listener (or equivalent final-attempt check) in `ai-schedule.processor.ts` that emits `schedule.ai_job.failed` when BullMQ marks the job permanently failed; frontend-engineer needs a corresponding `ShiftContext`/`useShiftManagement` handler (frontend TDD §4.1) to clear the "generating…" state and show an error toast, mirroring how `schedule.ai_job.completed` is already consumed today.*

Server publishes via Redis pub/sub (Socket.io Redis adapter, FDD §8.3.1) so any Nest instance can emit regardless of which instance holds the originating WebSocket connection. Payloads are intentionally thin IDs, not full entities — the client re-fetches via REST, which re-runs tenant scoping and RBAC on that fetch; the WebSocket layer is a "something changed, go check" signal, never a data-bearing channel that could bypass the guards described in §4–§6.

## 11. AI Schedule Generation Pipeline (implements FDD §8.5)

```typescript
// Job contract — apps/api/src/schedules-ai/ai-schedule.processor.ts
interface AiScheduleJobData {
  restaurantId: string;
  companyId: string;
  requestedByUserId: string;
  weekStartDate: string; // ISO date, restaurant-local
  constraints: { staffIds: string[]; targetHoursPerStaff?: Record<string, number> };
}
```

Flow: `POST /restaurants/:id/schedules/ai-generate` validates `@RequiresFeature('AI_SCHEDULING')`, enqueues `AiScheduleJobData` via BullMQ, returns `{ jobId }` immediately (HTTP request never blocks on the Gemini call). The processor calls Gemini, parses the response into a batch of draft `Shift` rows with `source: AI_GENERATED` and a `draftBatchId` (not yet visible to staff/kiosk views — draft shifts are excluded from all staff-facing queries by a `WHERE draftBatchId IS NULL OR publishedAt IS NOT NULL` filter), then emits `schedule.ai_job.completed` over the gateway. A manager calls `POST .../publish` to set `publishedAt`, at which point the shifts become visible everywhere and a `shift.published` event fires. If Gemini errors or times out, the job fails and BullMQ's retry policy (3 attempts, exponential backoff) applies — a failure never partially writes shifts; the batch insert is one transaction. Once BullMQ exhausts all 3 attempts and marks the job permanently failed, the processor emits `schedule.ai_job.failed` (§10) — a distinct event from `schedule.ai_job.completed`, which is reserved for success paths only (see §10's 2026-09-09 revision note for why this isn't a status field on the same event).

**Cost/abuse control (resolves review finding #7):** each Gemini call has a real cost, and nothing previously stopped a company from calling `ai-generate` in a loop or letting draft batches accumulate forever. Two additions: a flat, plan-independent Redis rate limit per company (`throttle:ai-generate:<companyId>`, §12) as a safety net regardless of tier — plan-differentiated quotas are a natural extension once `billing` exists and real usage data does, not designed now (BILLING_FDD §14); and a daily BullMQ repeatable job that soft-deletes (`isDeleted=true`) any `Shift` row with `source=AI_GENERATED AND publishedAt IS NULL AND createdAt < now() - interval '7 days'` — an unpublished draft batch a manager never reviewed doesn't get to live forever.

## 12. Redis Key Namespace & TTLs

| Use (FDD §8.3 #) | Key pattern | TTL | Notes |
|---|---|---|---|
| 1. Socket.io adapter | `socket.io#/realtime#...` (library-managed) | n/a | Managed by `@socket.io/redis-adapter` |
| 2. BullMQ | `bull:ai-schedule:*` | n/a | Managed by BullMQ |
| 2. BullMQ | `bull:timelog-housekeeping:*` | n/a | Managed by BullMQ — abandoned-shift alert scan + safety-net auto-close (§8.4), unpublished AI draft-batch cleanup (§11). **One Worker, dispatching on `job.name`** — see revision note below; do not point a second, independently-coded Worker at this queue name. |

*Revision note (product-owner, 2026-09-08): implementation of §11's draft-batch cleanup job initially landed on its own queue (`ai-schedule-housekeeping`) rather than this one, on the grounds that two independently-coded BullMQ `Worker` instances both consuming `bull:timelog-housekeeping:*` — one in `timelogs`, one in `schedules-ai`, each only recognizing its own job type — would competing-consume each other's jobs and silently no-op them. That correctness concern is real, but it's an argument against two uncoordinated Workers sharing a queue, not an argument for two queues: the fix is a single Worker (owned by `timelogs`, per the original §8.4 wording "queue `timelog-housekeeping`, alongside §11's draft-shift cleanup") whose processor dispatches on `job.name` — one case for the abandoned-shift alert scan, one for the safety-net auto-close, one for the AI draft-batch cleanup. Provisioning a second BullMQ queue, repeatable-job schedule, and Worker for what is functionally the same class of low-frequency tenant housekeeping work is exactly the kind of infrastructure proliferation `INFRASTRUCTURE_FDD.md` §8/§10 warns against building ahead of real need — that principle isn't limited to AWS-level infra, it applies here too. Decision: merge the draft-batch cleanup job into the existing `timelogs` housekeeping processor as a third dispatched job type on the same queue; the separate `ai-schedule-housekeeping` queue is not blessed and should be removed. `schedules-ai` enqueues onto the shared queue (cross-module dependency on `timelogs`' queue name/job-name contract, not on its internals) rather than owning a competing Worker.*
| 3. Rate limiting | `throttle:pin:<restaurantId>:<staffId>`, `throttle:enroll:<restaurantId>` | rolling window (60s) | `nestjs-throttler` Redis storage |
| 3. Rate limiting | `throttle:ai-generate:<companyId>` | rolling window (24h) | Flat safety-net limit, plan-independent (§11, resolves review finding #7) |
| 3. Rate limiting | `throttle:invite:<companyId>` | rolling window (1h) | Caps `POST /companies/:id/invites` against mass-invite abuse (§6.4) |
| 3. Rate limiting | `throttle:login:<email>` | rolling window (15 min) | Caps failed `POST /auth/login` attempts per account — resolves gap flagged in review: no mitigation existed against credential-stuffing/brute-force on Owner/Manager accounts, which carry no MFA (FDD §3) |
| 3. Rate limiting | `throttle:mfa-challenge:<userId>` | rolling window (15 min) | Caps `POST /auth/mfa/challenge` attempts (§6.8) — scoped by the challenge token's *resolved* `userId`, not the token itself: `login()` mints a fresh `mfaChallengeToken` on every successful password login, so scoping by the token value would let a caller who already knows the password re-call `POST /auth/login` for a fresh, unthrottled bucket and keep brute-forcing the TOTP/recovery code indefinitely |
| 3. Rate limiting | `throttle:mfa-verify:<userId>`, `throttle:mfa-disable:<userId>` | rolling window (15 min) | Caps `POST /auth/mfa/verify` and `POST /auth/mfa/disable` (§6.8) — both accept a guessable 6-digit TOTP code (`disable` also accepts a recovery code) from an already-authenticated session, so the brute-force surface is real even though the caller already holds a valid access token |
| 3. Rate limiting | `throttle:password-reset:<email>` | rolling window (1h) | Caps `POST /auth/forgot-password` request spam per account, same reasoning as `throttle:invite` |
| 3. Rate limiting | `throttle:report-export:<restaurantId>` | rolling window (60s) | Shared bucket between `GET /restaurants/:id/reports/payroll` and its `/export.csv` sibling (§18.2) — both run the identical cursor-paginated `groupBy` over a caller-controlled up-to-1-year range; more generous than `throttle:enroll` since these routes are authenticated OWNER/MANAGER-only, not kiosk-facing |
| 3. Rate limiting | `throttle:client-errors:<companyId>:<ip>` (or `throttle:client-errors:<ip>` when no `companyId` was supplied) | rolling window (60s) | Caps `POST /client-errors` (§5, observability module) — 20/60s per scope; unauthenticated, so scoped by IP (and by client-supplied `companyId`, log-only context, when present) rather than by a resolved tenant |
| 4. Caching — flags | `flags:<companyId>:<key>` | 300s | §7 |
| 4. Caching — refresh revocation | `refresh:revoked:<tokenHash>` | matches token's remaining TTL | O(1) revocation check instead of a DB round trip per refresh |
| 4. Caching — payroll policy | `policy:restaurant:<id>` / `policy:company:<id>` | 300s, invalidated on write | Read on every clock-out; write is rare (manager settings screen) |

## 13. DTO, Validation & Serialization Conventions

### 13.1 Request DTOs — `class-validator` + `class-transformer`

Every request DTO (`Create*Dto`, `Update*Dto`, query DTOs) lives in `packages/types`, decorated with `class-validator`. Global pipe:

```typescript
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,            // strip properties with no decorator
  forbidNonWhitelisted: true, // ...and reject the request instead of silently dropping them
  transform: true,            // class-transformer coerces query/path strings into declared types first
}));
```

`forbidNonWhitelisted: true` matters specifically here: a client sending `companyId` in a request body must be **rejected**, not silently ignored — silently dropping it would make "the tenant is always resolved server-side from the JWT, never from client input" (§4) a convention instead of an enforced invariant.

### 13.2 Response DTOs — `class-transformer`, default-deny

Every response DTO (`*ResponseDto`) also lives in `packages/types`, decorated with `class-transformer` only (`@Expose`/`@Exclude`) — never `class-validator`, since the server produces these values, it doesn't validate them. Default-deny: `@Exclude()` at the class level, `@Expose()` per field that's safe to return. Anything not explicitly `@Expose()`d is dropped — a new column added to a Prisma model can't leak through a response DTO by accident; it has to be opted in.

```typescript
// packages/types/src/staff/staff-response.dto.ts
@Exclude()
export class StaffResponseDto {
  @Expose() @ApiProperty() id: string;
  @Expose() @ApiProperty() restaurantId: string;
  @Expose() @ApiProperty() name: string;
  @Expose() @ApiProperty({ nullable: true }) weeklyHourCap: number | null;
  @Expose() @ApiProperty() createdAt: Date;
  @Expose() @ApiProperty() updatedAt: Date;
  // pinHash has no @Expose() — excluded by default, cannot leak even if a
  // service accidentally passes the raw Prisma entity into plainToInstance()
}

// nested/relation fields need @Type() or class-transformer won't know their shape:
@Exclude()
export class RestaurantResponseDto {
  @Expose() @ApiProperty() id: string;
  @Expose() @ApiProperty() name: string;
  @Expose() @Type(() => StaffResponseDto) @ApiProperty({ type: [StaffResponseDto] }) staff?: StaffResponseDto[];
}
```

**Enforcement, not just convention:** a global `ClassSerializerInterceptor` (registered once via `APP_INTERCEPTOR` in `AppModule`, not opt-in per controller) runs on every response and calls `plainToInstance(Dto, data, { excludeExtraneousValues: true })`. `excludeExtraneousValues: true` is the setting that makes `@Exclude()`-by-default actually strip fields rather than pass them through — without it, `@Exclude`/`@Expose` are no-ops. A controller's return-type annotation (`Promise<StaffResponseDto>`) tells a reviewer what's meant to leave the process; the interceptor is what actually strips a raw Prisma entity's `pinHash` at runtime even if a service handed it one directly. This is the concrete mechanism behind every "never touches the response" claim elsewhere in this document — `User.passwordHash`, `Staff.pinHash`, `Device.secretHash`, `RefreshToken.tokenHash`.

Same DTO classes also carry `@nestjs/swagger`'s `@ApiProperty()` — three decorator sets (`class-validator` and/or `class-transformer`, plus `@ApiProperty`) on one class is the standard NestJS pattern. This is what `packages/api-client`'s OpenAPI generation reads, so the generated client's types match the runtime-enforced shape exactly rather than a hand-maintained parallel type that can drift.

### 13.3 Error Handling

- Domain errors (policy not found, code expired, device revoked) throw typed exceptions (`CodeExpiredException`, `DeviceRevokedException`) caught by a global `HttpExceptionFilter` that maps them to stable HTTP status + error-code payloads (`{ statusCode, errorCode, message }`) — `errorCode` is the stable contract `packages/api-client` and the frontends switch on, not the human-readable `message`.
- Every write to `Company`, `Restaurant`, `Staff`, `Shift`, `CompanyFeatureFlag`, `Device`, `PayrollAdjustmentPolicy`, `TimeLog` (added per §8.3, review finding #4), `CompanyMembership`/`RestaurantManager`/`Invite` (added per §6.4, review finding #8 — granting access to a company or restaurant is an audited event), and — *revision note (2026-09-24), added as each's respective now-in-scope feature landed* — `PayrollPeriod` (lock/reopen, §8.3), `UserMfa` (enroll/verify/disable, §6.8) goes through a shared `AuditLogInterceptor` that writes an `AuditLog` row post-commit — this is enforced structurally (the interceptor is registered on the relevant controllers, not opt-in per method) so no new mutating endpoint on these models can be added without also being audited. `Staff` and `Shift` are included on the same basis as every other tenant-owned CRUD entity here — adding/removing a staff member or editing a published schedule is exactly the kind of change the company-visible audit log (§5) and Platform Admin audit viewer (FDD §9.1) are meant to surface; there's no principled reason the model list should stop short of them. For `TimeLog` specifically, the interceptor captures the full pre-write row (not just the diffed fields) into `metadata.before`, since a correction (§8.3) needs the original punch times recoverable, not just "something changed." The interceptor also populates `AuditLog.restaurantId` whenever the audited entity carries one (all of the above except `Company`/`CompanyFeatureFlag`, which are company-level) — this is what makes the Manager-scoped filter on `GET /companies/:id/audit-log` (§5) possible without a join back to each entity type at read time.
- The exception filter logs the full error (stack + context) via the structured logger (§14) before mapping it to the client-facing envelope above — the stack trace reaches CloudWatch Logs, never the HTTP response.

## 14. Logging & Observability

*Revision note: this section previously specced Pino shipping to Grafana Loki via a Promtail/Vector sidecar or Kubernetes daemonset. That contradicted `INFRASTRUCTURE_FDD.md` §8, which specs CloudWatch Logs and never provisions or costs a Loki stack — and "daemonset" is a Kubernetes concept that doesn't map to ECS Fargate (`INFRASTRUCTURE_FDD.md` §2), which has no nodes to run one on. Flagged in review; rewritten below to target CloudWatch, which `INFRASTRUCTURE_FDD.md` already provisions and costs.*

**Library:** [`nestjs-pino`](https://github.com/iamolegga/nestjs-pino) (wraps [Pino](https://getpino.io/)) replaces Nest's default console logger app-wide, in `apps/api` only — the three frontends are out of scope for this backend-logging design. Pino is chosen over Winston for this stack specifically because it's the lowest-overhead structured (JSON) logger available for Node, which matters on the hot path (every punch/clock-in request is logged) — not a stylistic preference. This choice is independent of the backend below: Pino just writes structured JSON to stdout; nothing about it assumes Loki or CloudWatch.

### 14.1 Setup

```typescript
// apps/api/src/main.ts
const app = await NestFactory.create(AppModule, { bufferLogs: true });
app.useLogger(app.get(Logger)); // nestjs-pino's Logger — replaces Nest's default from this point on
```

```typescript
// apps/api/src/common/logging/logger.module.ts
LoggerModule.forRootAsync({
  useFactory: (config: ConfigService) => ({
    pinoHttp: {
      level: config.get('LOG_LEVEL', 'info'),
      base: { service: 'api', env: config.get('NODE_ENV'), version: config.get('APP_VERSION') },
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'req.body.password',
          'req.body.pin',
          '*.passwordHash', '*.pinHash', '*.secretHash', '*.tokenHash',
        ],
        censor: '[redacted]',
      },
      genReqId: (req) => req.headers['x-request-id'] ?? randomUUID(),
      transport: config.get('NODE_ENV') === 'development' ? { target: 'pino-pretty' } : undefined,
    },
  }),
  inject: [ConfigService],
})
```

Production emits raw JSON lines to stdout (no `pino-pretty` transport — that's dev-only, since pretty-printing costs throughput and containers don't need human formatting). This is the entire integration point with the log backend, and it requires **zero extra infrastructure**: the ECS Fargate task definition's `awslogs` log driver (`INFRASTRUCTURE_FDD.md` §2/§6) captures container stdout directly and ships it to **CloudWatch Logs** — no sidecar, no daemonset, nothing new to provision, run, or pay for beyond what's already in the infra plan. The app never talks to CloudWatch directly, holds no AWS credentials for logging, and has no CloudWatch-specific code — the log driver is a task-definition setting, not application code. Querying/alerting happens via **CloudWatch Logs Insights** (its query language, not LogQL) and **CloudWatch Alarms** against Insights queries.

### 14.2 Field contract

Because Logs Insights queries and Alarms match on exact field names, these names are a **stable contract**, not incidental — renaming one silently breaks every saved query/alarm built against it:

| Field | Meaning |
|---|---|
| `level`, `time`, `msg` | Pino defaults |
| `context` | Nest module/class emitting the log (nestjs-pino sets this automatically per injected logger) |
| `requestId` | Propagated from `x-request-id` or generated per request (`genReqId` above) |
| `companyId`, `restaurantId` | Attached once `TenantGuard` resolves them (§4.1) — via a request-scoped logger binding, not passed manually at every call site |
| `userId` / `deviceId` | Whichever principal type made the request (§6) |
| `statusCode`, `responseTimeMs` | From `pinoHttp`'s automatic request/response log |
| `err` | Full error object (message, stack, code) — only present on error-level logs |

### 14.3 Scope: distinct from `AuditLog`

This logger and the `AuditLog` Postgres table (§13.3) are both "logs" in casual speech but serve different audiences and retention — don't conflate them when extending either:

| | Pino → CloudWatch Logs | `AuditLog` table |
|---|---|---|
| Audience | Platform engineering/ops | Platform Admin console (FDD §9.1), and implicitly the company itself |
| Content | Operational: errors, latency, request traces | Compliance: who changed what tenant-scoped entity, when |
| Retention | Short (CloudWatch log-group retention policy, e.g. 30 days) | Permanent, queryable per-company |
| Cross-tenant visibility | Yes, to ops, since it's not exposed to customers | No — scoped like any other tenant data (§4) when ever exposed to a company |

### 14.4 Deferred (not built now)

Metrics beyond CloudWatch's own ECS/RDS/ElastiCache service metrics (`INFRASTRUCTURE_FDD.md` §8), and distributed tracing (e.g. AWS X-Ray or an OpenTelemetry-compatible APM), are natural next steps on the same AWS-native stack, but nothing beyond structured logging is being built until a concrete need for one of those is raised — matches `INFRASTRUCTURE_FDD.md` §8's own "explicitly deferred" framing for tracing/APM; noted here only so the seam isn't rediscovered from scratch later.

## 15. Testing Plan (elaborates FDD §11)

- `tenant-isolation.e2e-spec.ts`: for every tenant-scoped model, assert Company A's JWT against Company B's resource id returns 404 (not 403 — existence itself isn't disclosed), for read, update, and delete.
- `feature-flags.e2e-spec.ts`: `@RequiresFeature`-gated endpoint returns 403 for a company with the flag off; asserts no route exists under `apps/web-admin`'s controller set that can write `CompanyFeatureFlag` (grep-based structural test, not just a runtime probe). Includes the regression case for the `hasActivePlan` fix (§7.1/§7.2): a test-double resolver returning `{ hasActivePlan: true, featureKeys: [] }` (an active FREE plan granting nothing) must NOT enable a feature whose `Feature.defaultEnabled = true` — distinct from the `NoopPlanContextResolver` case (`hasActivePlan: false`), which correctly falls through to the catalog default.
- `payroll-adjustment.calculator.spec.ts` (unit, not e2e): table-driven tests over `computePaidMinutes` covering each `RoundingDirection`, grace-period boundary cases, auto-deduct threshold edge (`workedMinutes === threshold` exactly), and the "no policy" null case.
- `device-trust.e2e-spec.ts`: concurrent redemption of one code resolves exactly one 201 and one 409; a revoked device's token is rejected on the next punch attempt within the same test (no propagation delay tolerated).
- `plan-gated-limits.e2e-spec.ts` (resolves review finding #3): restaurant/staff creation returns 402 once a test-double `PlanContextResolver` reports the count at capacity; asserts the check is skipped entirely (unlimited) when `NoopPlanContextResolver` is the active provider — this is what pins down "no limits pre-billing" as a tested behavior, not just a comment.
- `timelog-correction.e2e-spec.ts` (resolves review finding #4): a correction recomputes `paidMinutes`/`breakMinutes` per §8.1's formula from the corrected times; the pre-correction values remain readable via `GET /timelogs/:id/history`; a `MANAGER` from a different restaurant is rejected with 404, not 403 (§4.3's disclosure rule applies here too).
- `ai-schedule-abuse.e2e-spec.ts` (resolves review finding #7): a request past the `throttle:ai-generate:<companyId>` threshold (§12) is rejected; the daily cleanup job soft-deletes a seeded unpublished draft batch older than 7 days and leaves a published one untouched.
- `abandoned-shift.e2e-spec.ts` (resolves review finding #5): a seeded open `TimeLog` past the alert threshold fires `timelog.abandoned_alert` exactly once even across multiple scan runs (`abandonedAlertSentAt` guards re-firing); one past the 16-hour hard cap gets `clockOutAt`/`paidMinutes`/`autoClosedAt` set by the safety-net job and is visible via `GET /timelogs/:id/history`.
- `invite-flow.e2e-spec.ts` (resolves review finding #8): accepting a valid token for an email with no existing `User` creates the account + role row in one transaction; accepting for an existing `User` attaches the role without a password; a second accept on the same (now-consumed) token is rejected; a `MANAGER` attempting `POST /companies/:id/invites` is rejected (Owner-only); a request past `throttle:invite:<companyId>` (§12) is rejected.
- `company-audit-log.e2e-spec.ts` (resolves the Manager-visibility gap): an `OWNER` sees audit entries across all their restaurants; a `MANAGER` sees only entries where `restaurantId` matches a restaurant they manage, even when querying the same `GET /companies/:id/audit-log` endpoint with no additional params.
- `payroll-report.e2e-spec.ts` (§18): the JSON report's per-staff `paidMinutes`/`breakMinutes` totals for a date range equal the sum of the underlying `TimeLog` rows exactly (no independent recomputation); the CSV export endpoint returns byte-identical row data to the JSON report for the same query, differing only in encoding; a `MANAGER` gets data scoped to their own restaurant(s) only, matching the audit-log endpoint's scoping rule (§5).
- `company-suspension.e2e-spec.ts` (resolves gap flagged in review): suspending a company (`status=SUSPENDED`) rejects that company's `OWNER`/`MANAGER` login and kiosk punch requests with 403 via `TenantGuard` (§4.1); reinstating (`status=ACTIVE`) immediately restores both, in the same test run (no propagation delay tolerated); a `PLATFORM_ADMIN` request against a suspended company is never blocked.
- `double-clockin.e2e-spec.ts` (resolves gap flagged in review): two concurrent `POST /staff/:id/clock-in` requests for the same staff member resolve exactly one 201 and one 409 (`AlreadyClockedInException`), asserting §3's partial unique index, not just application-level sequencing.
- `weekly-hour-cap.e2e-spec.ts` (resolves gap flagged in review): a clock-out that pushes a staff member's week-to-date paid minutes to/past `weeklyHourCap` fires `timelog.weekly_cap_alert` exactly once and writes an `AuditLog` row, without altering `paidMinutes` on any `TimeLog` (§8.5's "alert, never block" behavior); a staff member with no `weeklyHourCap` set never fires it regardless of hours worked.
- `membership-revocation.e2e-spec.ts` (resolves offboarding gap flagged in review, §6.5): a revoked `RestaurantManager`'s existing JWT can no longer pass `AuthorizationService`'s restaurant-membership check on its next request; a sole `OWNER`'s own `CompanyMembership` cannot be revoked (409, `LastOwnerCannotBeRemovedException`); both revocation endpoints write an `AuditLog` row.

## 16. Deployment Topology (elaborates FDD §10)

`docker-compose.yml` services: `postgres`, `redis`, `adminer`, plus (dev-only) `api` running both HTTP and the BullMQ worker in-process via `nest start`. Production split — separating the BullMQ worker into its own container so a slow Gemini call can't starve HTTP request-handling capacity — is not yet decided in either FDD; flagged here as the concrete reason that split matters, and tracked as an open item in `INFRASTRUCTURE_FDD.md` §12 now that the hosting target (ECS Fargate) is picked.

*Revision note (2026-09-24): decided and shipped — in-process (unchanged default) in dev, a separate worker process in production, gated by a new `WORKER_MODE` env var (`web` | `worker` | `all`, default `all`). `BaseQueueService.onModuleInit()` (`packages/queue/src/base-queue.service.ts`) always constructs the producer-side BullMQ `Queue` regardless of mode (a `web` process must still be able to enqueue jobs), but skips constructing the consumer-side `Worker` when `WORKER_MODE=web`. `apps/api/src/worker.main.ts` is a new entrypoint that boots the same `AppModule` via `NestFactory.createApplicationContext()` — no HTTP listener, no Socket.io wiring — so the same providers/processors (`AbandonedShiftProcessor`, `EmailSuppressionProcessor`, `BillingEventProcessor`, `AiScheduleProcessor`) instantiate there instead. `apps/api/Dockerfile` is unchanged at the default `CMD` (still boots `main.js`); the same image runs as the worker process by overriding the container command to run `worker.main.js` with `WORKER_MODE=worker` set — no second image/build. The corresponding ECS worker-service compute template is deferred (see `INFRASTRUCTURE_FDD.md` §12's matching revision note) — not built as part of this change.*

## 17. Open Technical Questions

- **Rounding/grace interaction**: §8's `applyRounding` NEAREST-with-grace formula is a first-pass interpretation of FDD §6's fields, now internally consistent with its own worked example (fixed in review — grace only affects NEAREST, not UP/DOWN), but it still hasn't been validated against a real payroll-policy example from a customer. Confirm with product before this ships past Phase 5.

  *Revision note (2026-09-08, product-owner): this trigger has now fired — the `payroll-policies` module is being built. Decided: implement `applyRounding` exactly as specified above, unchanged, and treat that as the confirmed v1 formula. There is no live customer to validate against yet (this is a greenfield build with no data migration path, FDD §3), so "validate against a real customer example" cannot be satisfied before code exists — holding the engine unbuilt for a validation input that doesn't exist yet would be indefinite deferral without a real trigger, not a genuine open question (see product-owner's "don't defer a fired trigger by reflex"). The formula's own worked example (§8.1) is the specification of record. If a real customer's payroll policy surfaces a mismatch post-launch, that is a bug report against this spec to fix going forward — not license to have silently reinterpreted the formula now. No change to the algorithm itself.*

  *Revision note (2026-09-09, product-owner): Phase 5 has now merged with `applyRounding` implemented per the above, and this item is flagged as blocking Phase 5 final QA — the trigger this time is "run the concrete worked example," not "wait for a customer." Did that: swept every remainder value (1..increment-1) for a realistic 15-minute-increment / 5-minute-grace policy, then again for a grace period wider than half the increment. Two distinct findings:*

  *1. For any `gracePeriodMinutes ≤ increment / 2` (every realistic policy — a grace period wider than half the rounding increment isn't a meaningful configuration), the two grace conditions (`remainder >= increment - grace` and `remainder <= grace`) are geometrically nested entirely inside the corresponding half of the plain-midpoint split. The grace clauses can never fire on a remainder that plain "nearest" wouldn't already resolve the same way. Concretely, for increment=15/grace=5: remainders 1-7 resolve to `floor` and 8-14 resolve to `ceil` — identical to what `remainder < increment/2 ? floor : ceil` alone would produce. This is not a bug — it doesn't misbehave — but it means `gracePeriodMinutes` is a documented no-op across its entire realistic range. That's a real gap between what §8.1's own comment claims ("widens the zone that snaps to each boundary") and what the code does, and the worked example the comment cites (remainder=13, grace=5) never actually demonstrates a case where grace changes the outcome versus plain nearest — it was never possible to construct one in the valid domain.*

  *2. For `gracePeriodMinutes > increment / 2` — the only region where grace could actually diverge from plain nearest — the two grace conditions overlap (e.g., increment=15/grace=8: `remainder <= 8` and `remainder >= 7` both match remainder=7 and remainder=8), and because the ternary checks the ceil-condition first, ceil silently wins the overlap every time. Remainder=7 (below the 7.5 raw midpoint, and within the floor-grace zone) rounds to `ceil` anyway, contradicting both "nearest" and the floor-grace clause that was supposed to apply to it. This is an actual bug in the formula's condition ordering, not a policy ambiguity — the code doesn't do what its own comment says it does.*

  *Decision: this is an implementation defect to fix, not a further product tradeoff to weigh — the intended semantics were already specified correctly in §8.1's comment; the code just doesn't reach them outside a domain where they're moot. Fix at the policy-configuration boundary, not by adding more branch logic to `applyRounding`: `PayrollAdjustmentPolicy` create/update DTOs must reject (fail-closed, TDD §4.1) any `gracePeriodMinutes > Math.floor(roundingIncrementMinutes / 2)`. This is the minimal fix — it keeps `applyRounding` exactly as written (correct and non-contradictory throughout its now-enforced valid domain) rather than inventing a tie-break rule for a grace configuration no real payroll policy would set (INFRASTRUCTURE_FDD §8/§10's "don't build speculative behavior ahead of real need" applies equally to over-engineering a formula for an input we're instead going to disallow). Handing back to backend-engineer: add the DTO-level bound check plus `payroll-adjustment.calculator.spec.ts` cases at `grace === floor(increment/2)` (accepted, boundary) and `grace === floor(increment/2) + 1` (rejected at the policy layer, never reaches the calculator). No change to `applyRounding` itself — its algorithm is confirmed correct for all inputs it will now ever actually receive.*
- **`AsyncLocalStorage` vs. Nest's `REQUEST`-scoped providers** for `TenantGuard` context propagation (§4.1): both work; `AsyncLocalStorage` avoids the performance cost of request-scoped DI resolution on every provider in the graph, but needs care that it's set before Prisma middleware runs on any nested/parallel query. Prototype both in Phase 0.

  *Revision note (2026-09-24): this item is resolved and shipped — `AsyncLocalStorage` was chosen, per §4.1's design. `apps/api/src/common/tenant/tenant-context.ts` defines the store (`tenantContextStorage`) plus `getCompanyId()`/`getTenantContext()`/`runWithTenantContext()`/`setTenantContext()`. Confirmed via `grep -rn "Scope.REQUEST" apps/api/src` that no `REQUEST`-scoped provider exists anywhere in `apps/api` — the `Scope.REQUEST` alternative was not adopted. The store is established at the Express-middleware layer, not inside a Nest guard: `TenantContextMiddleware` (`apps/api/src/common/tenant/tenant-context.middleware.ts`) runs `tenantContextStorage.run({}, next)` once per request, and `TenantGuard` (`tenant.guard.ts`) then mutates that same store in place via `setTenantContext(...)` once it resolves `companyId`/`userId`/`role` from the JWT/device token. This split exists because `AsyncLocalStorage.enterWith` called from inside a Nest `CanActivate` guard does not reliably survive into later interceptors/controller/service code for that same request — a documented gotcha of Nest's RxJS-based pipeline internals — whereas establishing the store once at the middleware layer, then mutating it in place, propagates reliably through the rest of the pipeline. `apps/api/src/common/tenant/tenant-scoping.middleware.ts` (the Prisma middleware) reads `getCompanyId()` and throws fail-closed if it is absent for a tenant-scoped model query, per §4.1.*

---

## 17a. PIN Uniqueness Decision (Phase 2 Unblock, 2026-09-08)

*Revision note: The TDD §17 open question "PIN uniqueness scope" has been decided and documented here. The decision was made by product-owner and applies immediately to Phase 2 implementation.*

**Question (from §17):** bcrypt salts per-call, so `@@unique([restaurantId, pinHash])` cannot prevent two staff sharing a PIN within a restaurant. Should we (a) add a separate deterministic HMAC column for lookups, or (b) accept PIN collisions and rely on `staffId` disambiguation at the kiosk?

**Decision:** Implement **(b) — Accept PIN collisions and disambiguate at the kiosk via a staff-picker flow.**

**Rationale:**

1. **Fail-safe vs. speculative complexity:** Option (a) adds HMAC-key-rotation infrastructure, schema complexity (`pinHashForLookup` column), and key management burden. Option (b) is simpler — the collision is surfaced in UX (staff picker), not hidden. A transparent, user-facing disambiguation is fail-safe: a manager cannot accidentally clock in the wrong staff member.

2. **Scale and probability:** A typical restaurant has 10–50 staff. With a 4-digit PIN (10,000 possible values), the probability of accidental collision is low (roughly `50 / 10,000 ≈ 0.5%`). Collisions are rare enough that a staff-picker UI is an acceptable UX for the edge case.

3. **Consistent with "one real value, never hidden" (FDD §1):** Neither option creates a divergent view of data. Option (b) actually surfaces the collision transparently — a manager sees which staff member was clocked in, not a hidden guess.

4. **Don't build speculative infrastructure (INFRASTRUCTURE_FDD §8, §10):** HMAC key rotation and a second deterministic-hash column are operational/architectural overhead until PIN collisions become a real, demonstrated operational problem. We're not at that point.

5. **Brute-force defense is independent:** Rate limiting on PIN attempts (`throttle:pin:<restaurantId>:<staffId>`, TDD §12.3) provides account-level brute-force mitigation regardless of uniqueness enforcement.

**Implementation constraint (CRITICAL for Phase 2):** The **kiosk must always present a staff-picker when a PIN matches multiple staff.** If the kiosk code silently picks one match without prompting the user, the security and transparency guarantees break — you could accidentally clock in the wrong person. This is a mandatory requirement, not optional.

**What changes in the schema:** `@@unique([restaurantId, pinHash])` remains as-is (it cannot actually enforce uniqueness at the DB level due to bcrypt salting, but it reads as intent — the comment remains that PIN is per-restaurant). The actual uniqueness constraint never fires, which is correct: the application handles it via UX instead. No `pinHashForLookup` column or key-rotation logic is needed.

**Reference:** This decision unblocks Phase 2 Staff Management (TODO.md line 486).

## 18. Reporting & CSV Export (implements FDD Phase 6)

*Added in review — FDD §13 lists Phase 6 as "Reporting & dashboards (payroll views, CSV export)," and the FDD's own Out-of-Scope §3 already treats it as a settled deliverable ("after a payroll period has already been reported via CSV export (Phase 6)"), but nothing below §5's API surface previously designed it.*

### 18.1 Module

New `reporting` module in `apps/api`, `ReportingService` reading through the same tenant-scoped Prisma client as every other module — no special-casing. It only ever reads `TimeLog`/`Staff`/`Restaurant`; it computes nothing new — every number it returns is `paidMinutes`/`breakMinutes` as already computed once at clock-out (FDD §6, §8.1), aggregated, never recalculated. This is the same "one real value per record" principle applied to reporting: a report is a view over the existing truth, not a second computation path that could drift from it.

### 18.2 API Surface (extends §5's table)

| Module | Method & Path | Guard | Notes |
|---|---|---|---|
| reporting | `GET /restaurants/:id/reports/payroll?startDate&endDate` | `OWNER, MANAGER` (own restaurant only) | JSON: one row per `Staff`, `{ staffId, staffName, totalPaidMinutes, totalBreakMinutes, timeLogCount }`, summed over `TimeLog` rows with `clockInAt` in range |
| reporting | `GET /restaurants/:id/reports/payroll/export.csv?startDate&endDate` | Same as above | Streams the identical row set as CSV (`Content-Type: text/csv`, `Content-Disposition: attachment`) — one query, two renderers, so JSON and CSV can never disagree |
| reporting | `GET /companies/:id/reports/dashboard` | `OWNER` (company-wide), `MANAGER` (own restaurant(s) only, same scoping rule as `GET /companies/:id/audit-log`, §5) | Summary counters backing `StatTile`s: open shift count, open (unclosed) `TimeLog` count, `autoClosedAt`-pending correction count (TDD §8.4), active staff count — each a cheap `count()`/`groupBy`, not a payroll computation |

Both report endpoints accept a date range capped at 1 year (`BadRequestException` beyond that) — this is a query-cost guard, not a product limit; nothing about the FDD implies unbounded ranges need to be fast.

Both report endpoints are additionally rate-limited via `throttle:report-export:<restaurantId>` (§12, shared between the JSON and CSV variants of the same restaurant, since they run the identical cursor-paginated `groupBy` underneath) — a caller-controlled date range up to 1 year, re-run per page of staff, is a real, repeatable DB-cost endpoint in the same category as `throttle:ai-generate`/`throttle:enroll`.

**Timezone contract (documentation clarification, not a product decision):** `startDate`/`endDate` are full ISO-8601 UTC instants, and `ReportingService.parseAndValidateRange`'s 1-year cap and the underlying `TimeLog.clockInAt` range filter both operate on those instants directly — there is no `Restaurant.timezone`-aware conversion anywhere in this module. This is deliberate: the contract is that the *caller* is responsible for local-day-to-UTC-instant conversion before calling the API. Concretely, frontend TDD §11's (not yet built) `ReportDateRangePicker` must convert a manager's selected local calendar days into UTC instants using `Restaurant.timezone` (the same tz already on the `Restaurant` model, §3, and already used by §8.5's week-boundary math) before sending `startDate`/`endDate` — the API itself never guesses at a caller's intended timezone. This mirrors the existing split elsewhere in this document: any restaurant-local calendar math (week boundaries, AI schedule week-start) is done by the component that knows the relevant restaurant's tz, not assumed by a UTC-only backend endpoint.

### 18.3 CSV generation

Rows are streamed via Nest's `StreamableFile` over a Node `Readable` built from a cursor-based Prisma query (`cursor`/`take`, not `findMany` with no limit) — a company with a large staff roster and a wide date range must not require materializing the full result set in memory before the first byte is written. No new library dependency beyond a minimal CSV-row-encoding helper (escaping, not a full CSV parser — this is write-only).

### 18.4 Backend Testing

`payroll-report.e2e-spec.ts` (§15) — JSON/CSV agreement, no independent recomputation, and Manager restaurant-scoping, as listed in §15's testing plan above.
