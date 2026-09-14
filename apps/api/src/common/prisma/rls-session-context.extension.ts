import { Prisma } from '@prisma/client';
import { getCompanyId } from '../tenant/tenant-context';

/**
 * Mirrors the exact table list in `prisma/migrations/*_add_rls_policies/migration.sql` — every
 * model with a Postgres RLS policy reading `current_setting('app.current_company_id', true)`
 * (TDD §4.2). Kept as its own constant (rather than importing
 * `tenant-scoping.middleware.ts`'s `TENANT_SCOPED_MODELS`) because the two lists answer
 * different questions that happen to coincide today — this one is "which tables carry an RLS
 * policy," that one is "which tables the app-level fail-closed filter covers" — and they should
 * only be equal by inspection, not by accidental reuse of a single array with two responsibilities.
 */
export const RLS_PROTECTED_MODELS = new Set([
  'Restaurant',
  'RestaurantManager',
  'Staff',
  'Shift',
  'TimeLog',
  'Device',
  'DeviceEnrollmentCode',
  'CompanyFeatureFlag',
  'PayrollAdjustmentPolicy',
  'Invite',
  // BILLING_FDD §4 (Phase B0)/TDD §4.1: Subscription/Invoice/PaymentMethod are tenant-owned with
  // a required companyId and carry a `tenant_isolation` RLS policy
  // (20260909010000_add_billing_rls_policies) exactly like every other model above — this list
  // must agree with `tenant-scoping.middleware.ts`'s `TENANT_SCOPED_MODELS`, which already
  // included these three. `BillingEvent` is correctly omitted from both lists (nullable
  // companyId, unauthenticated webhook write path — see that file's comment).
  'Subscription',
  'Invoice',
  'PaymentMethod',
]);

/**
 * Propagates the AsyncLocalStorage tenant context (`getCompanyId()`, populated by `TenantGuard`
 * via `runWithTenantContext`/`setTenantContext`) into the Postgres session variable the RLS
 * policies above are actually written against. Without this, `current_setting(...)` is always
 * NULL for the non-superuser `shift_tracker_app` role production/test traffic runs as (TDD
 * §4.2), so `NULL = "companyId"` never matches — every write is rejected with `42501` and every
 * read is silently filtered to zero rows.
 *
 * Mechanism, and why this shape specifically:
 *
 * - `SELECT set_config('app.current_company_id', <companyId>, true)` is the parameterized
 *   equivalent of `SET LOCAL app.current_company_id = '<companyId>'` — the third argument
 *   (`is_local = true`) scopes it to the current transaction, same as `SET LOCAL`. Using
 *   `set_config` as an ordinary function call lets Prisma bind `companyId` as a real query
 *   parameter (via the tagged-template `$executeRaw`) instead of string-interpolating it into
 *   SQL text.
 * - It is batched together with the real operation using the *array* form of `$transaction`
 *   (`prisma.$transaction([setConfigCall, query(args)])`), not the interactive
 *   `$transaction(async (tx) => ...)` form. This codebase has already independently hit and
 *   documented (see `CompaniesService.acceptInvite`, `DevicesService.redeemEnrollmentCode`)
 *   that the interactive form's callback is not a reliable place to depend on
 *   AsyncLocalStorage-sourced values propagating consistently under this Prisma version. The
 *   array form has no such callback — both operations are queued up front (before either runs)
 *   and Prisma guarantees they execute in order, on the same connection, inside one transaction.
 * - `query(args)` — the continuation the extension's `$allOperations` hook receives — is safe to
 *   include directly: calling it does not re-enter this same hook, so there is no need for a
 *   recursion guard the way there would be if this instead tried to re-dispatch through
 *   `tx[model][operation](args)`.
 *
 * Queries with no `companyId` in context (most notably `platform-admin`'s
 * `PlatformPrismaService`, which never has this extension attached, and any accidental
 * non-tenant-scoped call reaching a tenant-scoped model) are passed through unwrapped. This
 * extension never enforces "must have a companyId" — that fail-closed throw already lives in
 * `tenantScopingMiddleware` (`$use`), registered independently. Skipping the wrap here (rather
 * than throwing again) avoids duplicating that check with a second, possibly-diverging code path.
 */
export const rlsSessionContextExtension = Prisma.defineExtension((prisma) =>
  prisma.$extends({
    name: 'rls-session-context',
    query: {
      $allModels: {
        async $allOperations({ model, args, query }) {
          if (!model || !RLS_PROTECTED_MODELS.has(model)) {
            return query(args);
          }

          const companyId = getCompanyId();
          if (!companyId) {
            return query(args);
          }

          const [, result] = await prisma.$transaction([
            prisma.$executeRaw`SELECT set_config('app.current_company_id', ${companyId}, true)`,
            query(args),
          ]);
          return result;
        },
      },
    },
  }),
);
