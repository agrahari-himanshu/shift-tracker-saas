# Plan: Close Out Deferred Technical Decisions

*2026-09-24*

## Context

Four open technical-decision items are listed across `docs/TDD/TECHNICAL_DESIGN.md`, `docs/TDD/FRONTEND_TECHNICAL_DESIGN.md`, and `docs/INFRASTRUCTURE_FDD.md`, each with a stated "decide before X ships" trigger that has already passed. Two are already resolved in code but not in docs; two are genuinely unbuilt. This plan closes all four.

## A1. AsyncLocalStorage vs REQUEST-scoped providers — doc-only

**State:** AsyncLocalStorage shipped. `apps/api/src/common/tenant/tenant-context.ts` (store + helpers `getCompanyId()`/`runWithTenantContext()`/`setTenantContext()`), `tenant-context.middleware.ts` (Express-layer `tenantContextStorage.run({}, next)` per request — done here rather than in a guard because `enterWith` inside a Nest `CanActivate` doesn't reliably survive into interceptors/controllers), `tenant.guard.ts` (`setTenantContext(...)`), `tenant-scoping.middleware.ts` (Prisma middleware, fail-closed read of `getCompanyId()`). No `Scope.REQUEST` providers exist anywhere in `apps/api`.

**Action:** Update `docs/TDD/TECHNICAL_DESIGN.md` §17's open item to a resolved `*Revision note (2026-09-24): AsyncLocalStorage chosen and shipped ...*`, citing §4.1's design and the Express-middleware-layer rationale. No code change.

## A2. BullMQ worker process split — decision + build

**State:** Workers run in-process with the API today. `packages/queue/src/base-queue.service.ts`'s `BaseQueueService.onModuleInit()` constructs both a `Queue` and a `Worker` per process; four processors (`AbandonedShiftProcessor`, `EmailSuppressionProcessor`, `BillingEventProcessor`, `AiScheduleProcessor`) register as ordinary providers inside their feature modules (`timelogs.module.ts`, `notifications.module.ts`, `billing.module.ts`, `schedules-ai.module.ts`). No separate worker entrypoint exists.

**Decision:** in-process in dev (unchanged); separate worker process in production, so a slow Gemini call can't starve HTTP request-handling capacity. Record in `docs/INFRASTRUCTURE_FDD.md` §12 and `docs/TDD/TECHNICAL_DESIGN.md` §16 as a `*Revision note*`.

**Implementation:**
1. Add `apps/api/src/worker.main.ts` — boots a Nest application context via `NestFactory.createApplicationContext(AppModule)` (no HTTP listener), instantiating the same providers/processors.
2. Add a `WORKER_MODE` env var (`web` | `worker` | `all`, default `all`) read in `apps/api/src/main.ts` and the new `worker.main.ts`. In `BaseQueueService.onModuleInit()`, gate `Worker` construction on `WORKER_MODE !== 'web'`; always construct the producer-side `Queue`.
3. Add a worker-mode command/target to `apps/api/Dockerfile` (or a second CMD override) so the same image can run as either service — this is consumed by the production compute template in the infrastructure plan.

**Files:** `apps/api/src/main.ts`, new `apps/api/src/worker.main.ts`, `packages/queue/src/base-queue.service.ts`, `apps/api/Dockerfile`.

**Test:** unit test asserting `BaseQueueService` does not construct a `Worker` when `WORKER_MODE=web`; existing queue e2e suites re-run unchanged under the `all` default.

## A3. Frontend error reporting — logging-proxy (build)

**State:** No error reporting or `ErrorBoundary` exists in any of `apps/web-admin`, `apps/web-kiosk`, `apps/web-platform`. Backend already has `@shift-tracker/logging` for structured JSON logs.

**Decision:** first-party logging-proxy (no third-party SDK) — route frontend errors through a backend endpoint into the existing structured-log pipeline (→ CloudWatch in production), keeping error data in-house.

**Implementation:**
1. Backend: `POST /client-errors` (lightly rate-limited via the existing Redis rolling-window helper used elsewhere). New DTO `packages/types/src/observability/client-error-report.dto.ts` (`message`, `stack`, `url`, `userAgent`, `appName`, `releaseHash`, optional `userId`/`companyId`). Handler writes through `@shift-tracker/logging` at `error` level — no new storage model.
2. Frontend: shared `AppErrorBoundary` component in `packages/ui`, mounted at the Page layer per `FRONTEND_TECHNICAL_DESIGN.md` line 151 (Pages own the top-level Suspense/error boundary). On catch, POSTs via `@shift-tracker/api-client`. Also register a `window.onerror`/`unhandledrejection` listener for errors outside React's render tree.
3. Wire the boundary into each app's root/Page layer: `apps/web-admin`, `apps/web-kiosk`, `apps/web-platform`.

**Doc:** resolve `FRONTEND_TECHNICAL_DESIGN.md` line 273's open item with a `*Revision note*` recording logging-proxy over Sentry.

**Test:** boundary catches a thrown render error and fires exactly one POST; backend validates the DTO and logs at `error` level; a flood of reports is rejected past the rate limit.

## A4. TimeLogRow virtualization — `@tanstack/react-virtual` (build)

**State:** `packages/ui/src/components/DataTable/DataTable.tsx` already exposes a `virtualize?: boolean` prop but it's a documented no-op — rows render via a plain `.map()`. `TimeLogsEditorView` renders `TimeLogRow` through `DataTable`. No virtualization library is installed.

**Decision:** adopt `@tanstack/react-virtual` (already assumed in `FRONTEND_TECHNICAL_DESIGN.md` §7.2); benchmark specifically against `TimeLogRow`'s tooltip-bearing row during the build and record the result in the doc. Fall back to `react-window` only if the benchmark fails.

**Implementation:** back `DataTable`'s `virtualize` prop with `useVirtualizer`, using measured (not fixed) row heights to accommodate `TimeLogRow`'s tooltip. Enable it at the `TimeLogsEditorView` call site once verified.

**Doc:** resolve `FRONTEND_TECHNICAL_DESIGN.md` line 271's open item with the benchmark outcome.

**Test:** a `DataTable` story/unit test with a large row count renders only a windowed subset of DOM nodes; a virtualized `TimeLogRow`'s tooltip still opens correctly on hover/focus.

## Order

A1 (doc) → A3 → A4 → A2. A2's production half depends on the compute template in the production-infrastructure plan.

## Verification

- A1: doc diff only, reviewed for accuracy against the shipped code.
- A2: `pnpm --filter api test` passes; manually start with `WORKER_MODE=web` and confirm no `Worker` connects to Redis (check BullMQ dashboard/logs); confirm `WORKER_MODE=worker` drains a queued job with no HTTP listener up.
- A3: trigger a deliberate render throw in dev, confirm one log line appears via the configured logging pipeline; hit `/client-errors` past its rate limit and confirm rejection.
- A4: render `TimeLogsEditorView` with 500+ rows, confirm DOM node count stays bounded via devtools; open a tooltip on a row scrolled into view.
