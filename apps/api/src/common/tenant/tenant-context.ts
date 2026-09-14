import { AsyncLocalStorage } from 'node:async_hooks';

export interface TenantContextValue {
  companyId?: string;
  restaurantId?: string;
  userId?: string;
  role?: string;
  deviceId?: string;
  /**
   * Narrow, explicitly-named exception mirroring TDD §4.2's Postgres-level
   * `*_bootstrap_lookup` RLS policies, but at the JS `tenantScopingMiddleware` layer
   * (TDD §4.1). Set ONLY via `runBootstrapBypass()`, scoped to exactly one of the "discover my
   * own tenant" ORM reads that run with no `companyId` in context by construction:
   * Invite.tokenHash, DeviceEnrollmentCode.code, Device.id, Subscription.providerSubscriptionId
   * / providerCustomerId (BILLING_FDD), and RestaurantManager.userId
   * (`AuthService.fetchMembershipsAndAssignments`, called from `login`/`refresh`). When true
   * and `companyId` is still absent, `tenantScopingMiddleware` passes the query through
   * unmodified instead of throwing or injecting a `companyId` filter — row visibility is still
   * governed exclusively by the matching Postgres bootstrap policy, never by this flag.
   * Irrelevant once `companyId` is present, and never set anywhere outside those reads.
   */
  bootstrapBypass?: boolean;
}

/**
 * Populated by `TenantGuard` before a handler runs (TDD §4.1). The Prisma tenant-scoping
 * middleware reads from this — never from anything passed by the client — so `companyId`
 * is always resolved server-side from the JWT/device token.
 */
export const tenantContextStorage = new AsyncLocalStorage<TenantContextValue>();

export function getTenantContext(): TenantContextValue | undefined {
  return tenantContextStorage.getStore();
}

export function getCompanyId(): string | undefined {
  return tenantContextStorage.getStore()?.companyId;
}

export function runWithTenantContext<T>(ctx: TenantContextValue, fn: () => T): T {
  return tenantContextStorage.run(ctx, fn);
}

/**
 * Mutates the current request's store in place rather than replacing it wholesale.
 *
 * Why mutate instead of `enterWith` from a Guard: `enterWith` called inside a Nest `CanActivate`
 * guard does NOT reliably survive into later interceptors/controller/service code for that same
 * request — a well-documented AsyncLocalStorage+Nest gotcha, since guard execution is mediated
 * through Nest's RxJS-based pipeline internals. The reliable fix is establishing the store once,
 * at the true Express-middleware layer (`TenantContextMiddleware`, wired in `AppModule`, which
 * runs before Nest's guard machinery), then having `TenantGuard` just fill in fields on that
 * same, already-active store object once it has resolved them from the JWT.
 */
export function setTenantContext(fields: Partial<TenantContextValue>): void {
  const store = tenantContextStorage.getStore();
  if (store) {
    Object.assign(store, fields);
  } else {
    // No middleware ran (e.g. a non-HTTP code path) — fall back to establishing a store here.
    tenantContextStorage.enterWith({ ...fields });
  }
}

export function isBootstrapBypass(): boolean {
  return tenantContextStorage.getStore()?.bootstrapBypass === true;
}

/**
 * Runs `fn` in a *nested* AsyncLocalStorage scope with `bootstrapBypass: true` layered onto
 * whatever store already exists (never mutating the outer/parent store) — so the exception is
 * visible only for the duration of `fn`, and never leaks to any query issued after it returns.
 * See `TenantContextValue.bootstrapBypass`'s doc comment for what this actually gates.
 */
export function runBootstrapBypass<T>(fn: () => Promise<T>): Promise<T> {
  const parent = tenantContextStorage.getStore() ?? {};
  return tenantContextStorage.run({ ...parent, bootstrapBypass: true }, fn);
}
