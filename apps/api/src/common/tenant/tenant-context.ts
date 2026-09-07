import { AsyncLocalStorage } from 'node:async_hooks';

export interface TenantContextValue {
  companyId?: string;
  restaurantId?: string;
  userId?: string;
  role?: string;
  deviceId?: string;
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
