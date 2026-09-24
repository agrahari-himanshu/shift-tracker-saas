import { Prisma } from '@prisma/client';
import { getCompanyId, isBootstrapBypass } from './tenant-context';

// Mirrors TDD §4.1's TENANT_SCOPED_MODELS set exactly.
const TENANT_SCOPED_MODELS = new Set([
  'Restaurant',
  'Staff',
  'Shift',
  'TimeLog',
  'Device',
  'DeviceEnrollmentCode',
  'CompanyFeatureFlag',
  'PayrollAdjustmentPolicy',
  'RestaurantManager',
  'Invite',
  // FDD §3 / TDD §8.3 (2026-09-24): payroll period locking, now in scope. `PayrollPeriod` is
  // tenant-owned (companyId denormalized, §4.3) exactly like every other model in this set.
  'PayrollPeriod',
  // BILLING_FDD §4 (Phase B0): Subscription/Invoice/PaymentMethod are always tenant-owned with
  // a required companyId — same fail-closed treatment as everything else above. BillingEvent
  // is deliberately NOT included here: its companyId is nullable until a queued job resolves
  // it (BILLING_FDD §4/§6) and the initial insert happens from an unauthenticated webhook
  // route with no companyId in AsyncLocalStorage context at all, by construction — the same
  // precedent already set for AuditLog's nullable companyId (platform/system-triggered writes).
  'Subscription',
  'Invoice',
  'PaymentMethod',
]);

/**
 * Fail-closed Prisma middleware (TDD §4.1): throws if a tenant-scoped model is queried with
 * no companyId in the AsyncLocalStorage context — it never silently skips the filter. The
 * only legal way around this middleware is `platform-admin`'s separate, explicitly-named
 * `platformPrisma` client, which never has this middleware attached.
 */
export function tenantScopingMiddleware(): Prisma.Middleware {
  return async (params, next) => {
    if (!TENANT_SCOPED_MODELS.has(params.model ?? '')) {
      return next(params);
    }

    const companyId = getCompanyId();
    if (!companyId) {
      if (isBootstrapBypass()) {
        // Narrow, explicitly-named exception (TDD §4.2's 2026-09-08 "SUPERSEDES" revision
        // note, extended to this JS layer) for the "discover my own tenant" bootstrap reads —
        // Invite.tokenHash, DeviceEnrollmentCode.code, Device.id,
        // Subscription.providerSubscriptionId/providerCustomerId (BILLING_FDD), and
        // RestaurantManager.userId (AuthService.fetchMembershipsAndAssignments, called from
        // login/refresh, both pre-auth) — which run with no companyId in context by
        // construction (unauthenticated, or not-yet-authenticated, by design). Set ONLY via
        // `runBootstrapBypass()`, scoped to exactly one such query. Passing through here does
        // NOT widen visibility: the query remains fully subject to Postgres RLS, gated by a
        // matching `*_bootstrap_lookup` PERMISSIVE FOR SELECT policy that only ever admits the
        // row(s) whose token/code/id/userId equals a session variable set immediately before
        // the read (see `bootstrapLookup()`) — a single row for the token/code/id cases, or
        // every row for one `userId` in RestaurantManager's case (a user can manage more than
        // one restaurant). This middleware's own fail-closed throw below still applies to
        // every other tenant-scoped query in the system.
        return next(params);
      }
      throw new Error(
        `Tenant-scoped query on ${params.model} with no companyId in request context`,
      );
    }

    if (
      ['findUnique', 'findFirst', 'findMany', 'count', 'updateMany', 'deleteMany', 'aggregate', 'groupBy'].includes(
        params.action,
      )
    ) {
      params.args = params.args ?? {};
      params.args.where = { ...params.args.where, companyId };
    }
    if (params.action === 'create') {
      params.args.data = { ...params.args.data, companyId };
    }
    if (params.action === 'createMany' && Array.isArray(params.args?.data)) {
      params.args.data = params.args.data.map((row: Record<string, unknown>) => ({
        ...row,
        companyId,
      }));
    }
    if (['update', 'delete'].includes(params.action)) {
      // `where` must already scope by id; adding companyId means a cross-tenant id can never match.
      params.args.where = { ...params.args.where, companyId };
    }
    if (params.action === 'upsert') {
      params.args.where = { ...params.args.where, companyId };
      params.args.create = { ...params.args.create, companyId };
    }

    return next(params);
  };
}
