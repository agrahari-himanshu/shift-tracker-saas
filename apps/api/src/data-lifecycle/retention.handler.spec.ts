import { ConfigService } from '@nestjs/config';
import { RetentionHandler, DATA_RETENTION_DAYS_CONFIG_KEY } from './retention.handler';
import { DataErasureService } from './data-erasure.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';

/**
 * FDD/TDD §8.2 (2026-09-24 GDPR/CCPA revision) — retention job unit coverage, following the
 * exact-boundary discipline this codebase already applies to other numeric windows (e.g.
 * `abandoned-shift.e2e-spec.ts`'s 12h/16h cases): tests the exact-boundary and
 * one-day-inside/outside cases, not just "eventually purges".
 */
function makePrismaStub() {
  const companies: any[] = [];
  const staff: Record<string, any> = {};
  const auditLogs: any[] = [];
  let auditIdSeq = 1;

  return {
    company: {
      findMany: jest.fn(async () => companies),
    },
    staff: {
      findMany: jest.fn(async ({ where }: any) => {
        return Object.values(staff).filter((row: any) => {
          if ('isDeleted' in where && row.isDeleted !== where.isDeleted) return false;
          if ('erasedAt' in where && row.erasedAt !== where.erasedAt) return false;
          if (where.updatedAt?.lt && !(row.updatedAt < where.updatedAt.lt)) return false;
          return true;
        });
      }),
      findUnique: jest.fn(async ({ where }: any) => staff[where.id] ?? null),
      update: jest.fn(async ({ where, data }: any) => {
        Object.assign(staff[where.id], data);
        return staff[where.id];
      }),
    },
    auditLog: {
      findMany: jest.fn(async () => []),
      update: jest.fn(async () => undefined),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `audit-${auditIdSeq++}`, createdAt: new Date(), ...data };
        auditLogs.push(row);
        return row;
      }),
    },
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    __companies: companies,
    __staff: staff,
    __auditLogs: auditLogs,
  };
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

describe('RetentionHandler.runPurge (FDD/TDD §8.2 — configurable retention window)', () => {
  it('purges a soft-deleted Staff row exactly at the boundary + 1 day (past the window)', async () => {
    const prisma = makePrismaStub();
    prisma.__companies.push({ id: 'company-1', isDeleted: false, updatedAt: new Date() });
    prisma.__staff['staff-old'] = {
      id: 'staff-old',
      restaurantId: 'rest-1',
      companyId: 'company-1',
      name: 'Old Staff',
      pinHash: 'hash',
      employmentDetails: null,
      isDeleted: true,
      erasedAt: null,
      updatedAt: daysAgo(91), // 90-day window + 1 day inside
    };
    const config = new ConfigService({ [DATA_RETENTION_DAYS_CONFIG_KEY]: 90 });
    const erasureService = new DataErasureService(prisma as any, new AuditLogService(prisma as any));
    const handler = new RetentionHandler(prisma as any, config, erasureService);

    await runWithTenantContext({}, () => handler.runPurge());

    expect(prisma.__staff['staff-old'].erasedAt).toBeInstanceOf(Date);
    expect(prisma.__staff['staff-old'].name).not.toBe('Old Staff');
  });

  it('does NOT purge a soft-deleted Staff row exactly at the boundary (not yet past the window)', async () => {
    const prisma = makePrismaStub();
    prisma.__companies.push({ id: 'company-1', isDeleted: false, updatedAt: new Date() });
    prisma.__staff['staff-exact'] = {
      id: 'staff-exact',
      restaurantId: 'rest-1',
      companyId: 'company-1',
      name: 'Exact Boundary Staff',
      pinHash: 'hash',
      employmentDetails: null,
      isDeleted: true,
      erasedAt: null,
      updatedAt: daysAgo(90), // exactly at the 90-day boundary — `lt`, not `lte`
    };
    const config = new ConfigService({ [DATA_RETENTION_DAYS_CONFIG_KEY]: 90 });
    const erasureService = new DataErasureService(prisma as any, new AuditLogService(prisma as any));
    const handler = new RetentionHandler(prisma as any, config, erasureService);

    await runWithTenantContext({}, () => handler.runPurge());

    expect(prisma.__staff['staff-exact'].erasedAt).toBeNull();
    expect(prisma.__staff['staff-exact'].name).toBe('Exact Boundary Staff');
  });

  it('does NOT purge a soft-deleted Staff row one day inside the window', async () => {
    const prisma = makePrismaStub();
    prisma.__companies.push({ id: 'company-1', isDeleted: false, updatedAt: new Date() });
    prisma.__staff['staff-recent'] = {
      id: 'staff-recent',
      restaurantId: 'rest-1',
      companyId: 'company-1',
      name: 'Recent Staff',
      pinHash: 'hash',
      employmentDetails: null,
      isDeleted: true,
      erasedAt: null,
      updatedAt: daysAgo(89), // 1 day inside the 90-day window
    };
    const config = new ConfigService({ [DATA_RETENTION_DAYS_CONFIG_KEY]: 90 });
    const erasureService = new DataErasureService(prisma as any, new AuditLogService(prisma as any));
    const handler = new RetentionHandler(prisma as any, config, erasureService);

    await runWithTenantContext({}, () => handler.runPurge());

    expect(prisma.__staff['staff-recent'].erasedAt).toBeNull();
  });

  it('does NOT purge a Staff row that is not soft-deleted, regardless of age', async () => {
    const prisma = makePrismaStub();
    prisma.__companies.push({ id: 'company-1', isDeleted: false, updatedAt: new Date() });
    prisma.__staff['staff-active'] = {
      id: 'staff-active',
      restaurantId: 'rest-1',
      companyId: 'company-1',
      name: 'Active Staff',
      pinHash: 'hash',
      employmentDetails: null,
      isDeleted: false,
      erasedAt: null,
      updatedAt: daysAgo(500),
    };
    const config = new ConfigService({ [DATA_RETENTION_DAYS_CONFIG_KEY]: 90 });
    const erasureService = new DataErasureService(prisma as any, new AuditLogService(prisma as any));
    const handler = new RetentionHandler(prisma as any, config, erasureService);

    await runWithTenantContext({}, () => handler.runPurge());

    expect(prisma.__staff['staff-active'].erasedAt).toBeNull();
  });

  it('purges every Staff row (regardless of its own isDeleted) once its Company is canceled past the window', async () => {
    const prisma = makePrismaStub();
    prisma.__companies.push({ id: 'company-canceled', isDeleted: true, updatedAt: daysAgo(91) });
    prisma.__staff['staff-of-canceled-company'] = {
      id: 'staff-of-canceled-company',
      restaurantId: 'rest-1',
      companyId: 'company-canceled',
      name: 'Never Soft-Deleted Staff',
      pinHash: 'hash',
      employmentDetails: null,
      isDeleted: false, // never individually soft-deleted
      erasedAt: null,
      updatedAt: new Date(), // recently touched — irrelevant once the company itself is canceled
    };
    const config = new ConfigService({ [DATA_RETENTION_DAYS_CONFIG_KEY]: 90 });
    const erasureService = new DataErasureService(prisma as any, new AuditLogService(prisma as any));
    const handler = new RetentionHandler(prisma as any, config, erasureService);

    await runWithTenantContext({}, () => handler.runPurge());

    expect(prisma.__staff['staff-of-canceled-company'].erasedAt).toBeInstanceOf(Date);
  });

  it('respects a configured retention window other than the default', async () => {
    const prisma = makePrismaStub();
    prisma.__companies.push({ id: 'company-1', isDeleted: false, updatedAt: new Date() });
    prisma.__staff['staff-30d'] = {
      id: 'staff-30d',
      restaurantId: 'rest-1',
      companyId: 'company-1',
      name: '30 Day Staff',
      pinHash: 'hash',
      employmentDetails: null,
      isDeleted: true,
      erasedAt: null,
      updatedAt: daysAgo(31),
    };
    const config = new ConfigService({ [DATA_RETENTION_DAYS_CONFIG_KEY]: 30 });
    const erasureService = new DataErasureService(prisma as any, new AuditLogService(prisma as any));
    const handler = new RetentionHandler(prisma as any, config, erasureService);

    await runWithTenantContext({}, () => handler.runPurge());

    expect(prisma.__staff['staff-30d'].erasedAt).toBeInstanceOf(Date);
  });

  it('never touches payroll-affecting data (does not query Shift/TimeLog at all)', async () => {
    const prisma = makePrismaStub();
    (prisma as any).shift = { findMany: jest.fn() };
    (prisma as any).timeLog = { findMany: jest.fn() };
    prisma.__companies.push({ id: 'company-1', isDeleted: false, updatedAt: new Date() });
    prisma.__staff['staff-old'] = {
      id: 'staff-old',
      restaurantId: 'rest-1',
      companyId: 'company-1',
      name: 'Old Staff',
      pinHash: 'hash',
      employmentDetails: null,
      isDeleted: true,
      erasedAt: null,
      updatedAt: daysAgo(91),
    };
    const config = new ConfigService({ [DATA_RETENTION_DAYS_CONFIG_KEY]: 90 });
    const erasureService = new DataErasureService(prisma as any, new AuditLogService(prisma as any));
    const handler = new RetentionHandler(prisma as any, config, erasureService);

    await runWithTenantContext({}, () => handler.runPurge());

    expect((prisma as any).shift.findMany).not.toHaveBeenCalled();
    expect((prisma as any).timeLog.findMany).not.toHaveBeenCalled();
  });
});
