# Plan: Out-of-Scope v1 Features → Implementation

*2026-09-24*

## Context

`docs/FEATURE_DESIGN.md` §3 and `docs/BILLING_FDD.md` §2/§14 list six features that were deliberately deferred out of v1, each with a stated "revisit trigger" (e.g. "before EU/CA go-to-market," "if customers need it"). None of those triggers have actually fired yet. The user has chosen to bring all six into scope now anyway.

Per this project's escalation discipline, crossing an "Out of Scope" boundary is a `product-owner` decision, not something an engineer decides while implementing. **Each feature below therefore starts with a `product-owner` step that records the scope-in as a dated `*Revision note*` in the doc section named**, before any code is written. This keeps the docs from silently drifting out of date as implementation happens (the exact failure mode the escalation discipline exists to prevent).

## Suggested order

**C4 → C5 → C3 → C1 → C2 → C6.** C4 (multi-break schema) unblocks C5 (meal-break rules need real break windows); the rest have no hard dependency and can be parallelized across engineers after C4 lands.

---

## C1. MFA for Owner/Manager/Platform Admin

- **Scope-in doc:** `FEATURE_DESIGN.md` §3 (line 32) + §7.1 (auth design).
- **Why deferred:** single-factor auth was a deliberate v2 decision — these accounts control PII and payroll data for potentially many employees.
- **Plan:** TOTP-based MFA. New `UserMfa` model (encrypted secret, `enabled` flag, hashed recovery codes). Enrollment flow returns a QR-encodable secret; login becomes two-step when `enabled`. New endpoints: `POST /auth/mfa/enroll`, `POST /auth/mfa/verify`, `POST /auth/mfa/disable`. Recovery-code path for lost devices. Per the access-symmetry invariant, enroll and disable must be equally direct — no enroll-only path. Every MFA state change (enroll, disable, recovery-code use) goes through the audit log.
- **Frontend:** enrollment screen (QR + manual-entry fallback + recovery codes shown once) and login-challenge screen in `web-admin`/`web-platform`.
- **Test:** enroll → challenge → successful login; recovery-code login path; disable revokes the requirement immediately; full audit coverage of all three state transitions.

## C2. GDPR/CCPA data lifecycle

- **Scope-in doc:** `FEATURE_DESIGN.md` §3 (line 31) + §8.2 (data lifecycle).
- **Why deferred:** only a terminal soft-delete (`isDeleted`) exists today, with no export, right-to-erasure, or retention mechanism.
- **Plan:**
  - **Export** — a per-subject (staff or user) data-export endpoint producing a structured bundle of everything held about them.
  - **Right-to-erasure** — a hard-delete/anonymization path distinct from the existing `isDeleted` soft-delete, tenant-scoped and fully audited, that actually removes PII rather than just hiding it.
  - **Retention** — a BullMQ housekeeping job (same pattern as the existing abandoned-shift job in `packages/queue`) that purges soft-deleted staff/canceled-company PII past a configurable retention window.
  - Sequence erasure/retention carefully against existing payroll and audit-log retention obligations — audit integrity must survive PII erasure (e.g. anonymize rather than delete audit rows referencing the subject).
- **Test:** export completeness against a seeded subject; erasure removes PII fields but leaves non-PII audit rows intact; retention job respects its configured boundary window exactly (not off-by-one).

## C3. Payroll period locking

- **Scope-in doc:** `FEATURE_DESIGN.md` §3 (line 33) + `TECHNICAL_DESIGN.md` §8.3/§8.4.
- **Why deferred:** `PATCH /timelogs/:id/correct` permits corrections at any time today, including after a payroll period has already been CSV-exported — this is real scope (a period entity with its own lifecycle), not a one-line change.
- **Plan:** new `PayrollPeriod` entity (restaurant- or company-scoped date range, `status: OPEN | LOCKED`). Gate the correction endpoint: a correction targeting a `TimeLog` inside a `LOCKED` period is refused outright (never silently applied — preserves the "one real value, never hidden" invariant), unless an explicit reopen workflow unlocks the period first (which itself re-flags it for re-export). Frontend: a lock/unlock control plus a locked-state indicator in the TimeLogs editor.
- **Test:** correction inside an `OPEN` period succeeds unchanged; inside a `LOCKED` period is refused per the fail-closed/404-not-403 pattern already used elsewhere; reopen → correct → re-lock round-trip; audit coverage of lock/unlock transitions.

## C4. Multiple breaks per shift

- **Scope-in doc:** `FEATURE_DESIGN.md` §3 (line 34) + §4.2 + `TECHNICAL_DESIGN.md` TimeLog schema (line 237).
- **Why deferred:** `TimeLog` models exactly one break window (`breakStartAt`/`breakEndAt`); two breaks today require two separate clock-in/out cycles.
- **Plan:** introduce a child `Break` entity (`timeLogId`, `startAt`, `endAt`), replacing the single break-window pair. Write a migration that backfills every existing `breakStartAt`/`breakEndAt` pair into one `Break` row per `TimeLog`. Update `computePaidMinutes()` in `apps/api/src/timelogs/payroll-adjustment.calculator.ts` to sum across N break windows instead of one. Kiosk flow gains repeatable break-start/break-end cycles within a single open `TimeLog`. This is the largest schema change in the workstream — do it first since C5 depends on real break windows.
- **Test:** extend `payroll-adjustment.calculator.spec.ts` with multi-break sum cases; verify the backfill migration is idempotent against a snapshot of existing data; kiosk e2e for a two-break shift.

## C5. Jurisdiction-specific overtime / meal-break rules

- **Scope-in doc:** `FEATURE_DESIGN.md` §3 (line 30) + §4.2 + §6.
- **Why deferred:** only a flat weekly cap + uniform rounding exists; no jurisdiction-specific daily-OT or meal-break-timing rules (e.g. California's >8hr daily overtime).
- **Plan:** extend `PayrollAdjustmentPolicy` (§6) with a jurisdiction ruleset (daily-OT threshold, required meal-break duration/timing). Layer rule evaluation into the payroll engine as ordered, composable rules applied *after* the existing rounding/grace/auto-deduct steps — overtime is a computed classification and a missed meal-break is a visibility signal to a manager, never a silent alteration of the underlying paid-minutes value (same "one real value" principle governing the existing weekly-cap alert). Depends on C4 for real per-break windows to evaluate meal-break timing against.
- **Test:** a California-style >8hr daily-OT worked example; a missed-meal-break flag; interaction ordering against the existing weekly cap and rounding steps (no double-counting, no silent value changes).

## C6. Billing deferred items

- **Scope-in doc:** `BILLING_FDD.md` §2 + §14.
- **Why deferred:** tax depth, annual-plan proration edge cases, enterprise custom pricing, and plan-tiered usage quotas were all explicitly out of scope for v1.
- **Plan** (adapter-first, per the provider-agnostic `PaymentProviderAdapter` principle):
  - **Tax computation depth** — enable each provider's native tax engine (Stripe Tax / Razorpay's equivalent) behind the adapter interface; normalize resulting tax fields into `Invoice`.
  - **Annual-plan proration** — handle the mid-year-downgrade-on-yearly-interval edge case inside each adapter's `changePlan` (Razorpay's downgrade-at-period-end behavior is already normalized as precedent); add the yearly case to the shared adapter contract suite.
  - **Enterprise custom pricing** — a manually-managed `Subscription` row with no live provider link; `Plan.key = ENTERPRISE` already exists in the schema — add an admin-only path to attach a negotiated price without going through a provider checkout session.
  - **Plan-tiered usage quotas** — replace today's flat per-company AI-generation safety-net limit (`TECHNICAL_DESIGN.md` §12) with per-plan quotas resolved through the existing `FeatureFlagService`/plan-context entitlement layer — never an inlined check in a controller.
- **Test:** extend `payment-provider.adapter.contract.spec.ts` so Stripe and Razorpay pass identically for both the tax and proration cases; an e2e quota test per plan tier; a feature-resolution test for the manually-managed enterprise subscription path.

## Cross-cutting notes

- Every change honors the project's fixed invariants: tenant scoping fail-closed with 404-not-403 on cross-tenant access, DTO expose/exclude discipline, audit coverage on every write, entitlement checks only through `AuthorizationService`/`FeatureFlagService`/`@RequiresFeature()`, and the banned-terminology list.
- Each feature should go through the normal `backend-engineer`/`frontend-engineer` → `reviewer` → `qa` loop after its `product-owner` scope-in step.
- If a doc section gets renumbered while recording a scope-in decision, grep all other docs for cross-references to that section number and update them in the same change.
