# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status: pre-implementation

This repository currently contains **design documents and a design-system reference only** — no
application code exists yet. There is no `package.json`, no `apps/`, no `packages/`, no
`prisma/`, no `docker-compose.yml`. FDD §13's "Phase 0" (Turborepo/pnpm scaffold, Prisma schema,
Docker Compose, CI skeleton) has not been started.

**Do not invent build/lint/test commands.** None exist yet. Once Phase 0 lands, commands will
follow the Turborepo/pnpm layout fixed in `docs/FEATURE_DESIGN.md` §10 and the deployment topology in
`docs/TDD/TECHNICAL_DESIGN.md` §16 — check those sections (and any `package.json`/`turbo.json` that
shows up later) rather than assuming a generic `npm run` convention.

## What this project is

**Shift Tracker SaaS** — a multi-tenant successor to a single-tenant Firebase app ("Staff Punch").
Companies sign up, create multiple restaurants, and run PIN-based kiosk clock-in/out, AI-assisted
scheduling, and configurable payroll adjustment rules on a real backend (NestJS + Prisma +
PostgreSQL + Redis) instead of Firebase. Billing/subscriptions is a separate sub-project on top of
the same platform.

Domain hierarchy: `Platform → Company → Restaurant → {Staff, Shift, TimeLog, Device}`.

## Source-of-truth documents — read the relevant one before making any change

| Document | Covers |
|---|---|
| `docs/FEATURE_DESIGN.md` (FDD) | Product shape and the tradeoffs that were actually debated (multi-tenancy model, feature flags vs. payroll policy, device trust, RBAC) |
| `docs/TDD/TECHNICAL_DESIGN.md` | Backend: Prisma schema, API surface, payroll/tenancy/device algorithms, WebSocket catalog, Redis key layout, testing plan |
| `docs/TDD/FRONTEND_TECHNICAL_DESIGN.md` | Frontend: pure component / View / Page layering, `constate` hook taxonomy, styling conventions |
| `docs/BILLING_FDD.md` | Billing & subscriptions — provider-agnostic `PaymentProviderAdapter`, plan model, feature-flag resolution extension |
| `docs/INFRASTRUCTURE_FDD.md` | AWS deployment target, secrets, email delivery, observability |
| `design-system/marine-design-system.md` (+ `.html`) | Visual token source for `packages/ui`'s MUI theme (FDD §9.3). This is a shared design-system reference (not Shift-Tracker-specific) — `component-audit.md`/`component-update-proposal.md` alongside it track an unrelated component-library gap analysis; don't treat them as this project's spec. |

**These are living documents.** They already contain `*Revision note:*` and "flagged in review"
amendments layered into them over time — section content can change between reads in the same
session, so re-read the live file before citing a section number from memory; never assume a
previous read is still current. Cross-references between documents cite section numbers directly
(e.g. "TDD §8.3") — if you renumber a section, grep every other doc for references to it and
update them in the same change (see the pattern already used when `docs/INFRASTRUCTURE_FDD.md`'s Open
Items section was renumbered §11→§12 to make room for its Email Delivery section).

The backend TDD states the governing rule for all of them (TDD §1): *"Nothing here should
contradict the FDD. If a decision made here turns out to need a product-level tradeoff the FDD
didn't already settle, that's a signal to go back and amend the FDD first, not to quietly decide
it here."*

## The 5-agent team (`.claude/agents/`)

This repo has specialized subagents already configured, each scoped to a slice of the docs above
and carrying the full invariant list for that slice — use them instead of re-deriving the rules
yourself:

- **backend-engineer** — `apps/api`, `prisma/schema.prisma`, backend DTOs. Owns multi-tenancy
  enforcement, DTO serialization, audit logging, the payroll adjustment engine, device trust.
- **frontend-engineer** — `web-kiosk`/`web-admin`/`web-platform`, `packages/ui`. Owns the
  pure-component/View/Page layering, the `constate` hook taxonomy, styling conventions.
- **reviewer** — checks a diff against this project's *specific* fixed invariants (tenant
  scoping, DTO expose/exclude, audit coverage, payroll formula order, frontend layering) — not a
  generic code-quality pass.
- **qa** — runs and extends the exact named test-suite matrix fixed in FDD §11 / TDD §15 & §18 /
  frontend TDD §8 & §11, including numeric boundary conditions the docs treat as load-bearing
  (grace-period edges, the 5min/10min/12h/16h/7-day/30-day windows).
- **product-owner** — the *only* place a genuine open product question gets decided (an "Out of
  Scope" item someone wants to cross, an "Open Item" whose resolution trigger has now occurred).
  Does not write or review code — decides, then amends the source doc.

**Escalation discipline:** don't guess on anything a document lists under "Out of Scope," "Open
Items," or "Open Technical/Frontend Questions" — route it to `product-owner` and get the decision
documented back into the doc before proceeding. This is the mechanism that keeps the docs from
silently drifting out of date as implementation happens.

## Non-negotiable invariants (top-level summary — full detail lives in the agent files above)

- **Multi-tenancy is fail-closed.** Every tenant-scoped query filters by `companyId`; the
  enforcement layer throws rather than silently returning unscoped data if `companyId` is
  missing. Cross-tenant access to an existing resource returns **404, never 403**.
- **One real value per record, never hidden.** No role sees a divergent version of the same
  underlying data (this is *why* the legacy app's `managerLogsTransform` behavior was dropped and
  a hidden payroll-adjustment toggle was rejected — FDD §1, §6). A cap/limit breach is a
  visibility signal to a manager, never a silent alteration of what actually gets paid.
- **Access is symmetric.** Anything with a grant path (invite, enrollment, feature flag override)
  needs an equally direct revoke path — don't ship one without the other.
- **No ad hoc entitlement or role checks.** Always through `AuthorizationService` /
  `FeatureFlagService` / `@RequiresFeature()` — never inlined in a controller or guard.
- **Banned terminology, anywhere in the codebase** (comments, identifiers, log messages):
  `tamper`, `fabricate`, `manipulate`, `spoof`, `forge`, `falsify`, `doctor`, `rig`, `deceive`,
  `fake`, `counterfeit`, or their inflections. This enforces the "one real value" principle above,
  not a style preference.
- **Platform-controlled-and-invisible vs. customer-controlled-and-visible are opposite access
  models, not interchangeable** — feature flags (FDD §5) are the former, payroll policy (FDD §6)
  is the latter; know which one a new mechanism is before designing it.

## Repo layout (current vs. planned)

Current: `docs/` (five design documents) + `design-system/` + `.claude/agents/`. Planned (FDD §10,
not yet scaffolded): a Turborepo/pnpm monorepo — `apps/{api,web-kiosk,web-admin,web-platform}`,
`packages/{ui,types,api-client,config}`, `prisma/`, `docker-compose.yml`.
