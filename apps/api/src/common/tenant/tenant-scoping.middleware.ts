import { Prisma } from '@prisma/client';
import { getCompanyId } from './tenant-context';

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
      throw new Error(
        `Tenant-scoped query on ${params.model} with no companyId in request context`,
      );
    }

    if (['findUnique', 'findFirst', 'findMany', 'count', 'updateMany', 'deleteMany'].includes(params.action)) {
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
