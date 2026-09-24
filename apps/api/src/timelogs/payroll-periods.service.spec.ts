import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PayrollPeriodsService } from './payroll-periods.service';

/**
 * TDD §3/§8.3 (2026-09-24 revision note, "payroll period locking") — unit coverage for
 * `PayrollPeriodsService`'s lock/reopen/create logic, independent of the HTTP layer (the
 * `AuditLogInterceptor`/audit-row-producing round trip is covered separately by
 * `test/payroll-periods.e2e-spec.ts`, which drives the real controllers against a real DB).
 */
describe('PayrollPeriodsService (TDD §8.3)', () => {
  function makePrismaStub(initial: any[] = []) {
    const rows = [...initial];
    return {
      payrollPeriod: {
        findUnique: jest.fn(async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null),
        findMany: jest.fn(async ({ where }: any) => {
          let result = rows.filter((r) => r.restaurantId === where.restaurantId);
          if (where.periodStart?.lte) {
            const coveringDate = where.periodStart.lte as Date;
            result = result.filter((r) => r.periodStart <= coveringDate);
          }
          if (where.periodEnd?.gt) {
            const coveringDate = where.periodEnd.gt as Date;
            result = result.filter((r) => r.periodEnd > coveringDate);
          }
          return [...result].sort((a, b) => b.periodStart.getTime() - a.periodStart.getTime());
        }),
        create: jest.fn(async ({ data }: any) => {
          const row = {
            id: `period-${rows.length + 1}`,
            status: 'OPEN',
            lockedAt: null,
            lockedByUserId: null,
            reopenedAt: null,
            reopenedByUserId: null,
            needsReexport: false,
            ...data,
          };
          rows.push(row);
          return row;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const row = rows.find((r) => r.id === where.id);
          Object.assign(row, data);
          return row;
        }),
      },
    };
  }

  it('createForRestaurant creates an OPEN period', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPeriodsService(prisma as never);

    const period = await service.createForRestaurant('restaurant-1', 'company-1', {
      periodStart: '2026-01-01T00:00:00.000Z',
      periodEnd: '2026-01-15T00:00:00.000Z',
    });

    expect(period.status).toBe('OPEN');
    expect(period.restaurantId).toBe('restaurant-1');
    expect(period.companyId).toBe('company-1');
  });

  it('createForRestaurant rejects a periodEnd at or before periodStart', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPeriodsService(prisma as never);

    await expect(
      service.createForRestaurant('restaurant-1', 'company-1', {
        periodStart: '2026-01-15T00:00:00.000Z',
        periodEnd: '2026-01-01T00:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('getById 404s an id that does not exist (cross-tenant/nonexistent, TDD §4.3)', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPeriodsService(prisma as never);

    await expect(service.getById('nope')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lock/reopen/re-lock round trip: needsReexport is set true on reopen and reset false on re-lock', async () => {
    const prisma = makePrismaStub([
      { id: 'period-1', restaurantId: 'restaurant-1', companyId: 'company-1', status: 'OPEN', needsReexport: false },
    ]);
    const service = new PayrollPeriodsService(prisma as never);

    const locked = await service.lock('period-1', 'user-owner');
    expect(locked.status).toBe('LOCKED');
    expect(locked.lockedByUserId).toBe('user-owner');
    expect(locked.lockedAt).toBeInstanceOf(Date);
    expect(locked.needsReexport).toBe(false);

    const reopened = await service.reopen('period-1', 'user-owner');
    expect(reopened.status).toBe('OPEN');
    expect(reopened.reopenedByUserId).toBe('user-owner');
    expect(reopened.reopenedAt).toBeInstanceOf(Date);
    expect(reopened.needsReexport).toBe(true);

    const relocked = await service.lock('period-1', 'user-owner');
    expect(relocked.status).toBe('LOCKED');
    expect(relocked.needsReexport).toBe(false);
  });

  describe('listByRestaurant', () => {
    it('returns all periods for the restaurant ordered by periodStart desc when no coveringDate is given', async () => {
      const prisma = makePrismaStub([
        {
          id: 'period-1',
          restaurantId: 'restaurant-1',
          companyId: 'company-1',
          status: 'OPEN',
          periodStart: new Date('2026-01-01T00:00:00.000Z'),
          periodEnd: new Date('2026-01-15T00:00:00.000Z'),
        },
        {
          id: 'period-2',
          restaurantId: 'restaurant-1',
          companyId: 'company-1',
          status: 'OPEN',
          periodStart: new Date('2026-02-01T00:00:00.000Z'),
          periodEnd: new Date('2026-02-15T00:00:00.000Z'),
        },
        {
          id: 'period-other-restaurant',
          restaurantId: 'restaurant-2',
          companyId: 'company-1',
          status: 'OPEN',
          periodStart: new Date('2026-01-01T00:00:00.000Z'),
          periodEnd: new Date('2026-01-15T00:00:00.000Z'),
        },
      ]);
      const service = new PayrollPeriodsService(prisma as never);

      const periods = await service.listByRestaurant('restaurant-1');

      expect(periods.map((p) => p.id)).toEqual(['period-2', 'period-1']);
    });

    it('filters to the period covering the given date (periodStart <= date < periodEnd)', async () => {
      const prisma = makePrismaStub([
        {
          id: 'period-1',
          restaurantId: 'restaurant-1',
          companyId: 'company-1',
          status: 'OPEN',
          periodStart: new Date('2026-01-01T00:00:00.000Z'),
          periodEnd: new Date('2026-01-15T00:00:00.000Z'),
        },
        {
          id: 'period-2',
          restaurantId: 'restaurant-1',
          companyId: 'company-1',
          status: 'OPEN',
          periodStart: new Date('2026-01-15T00:00:00.000Z'),
          periodEnd: new Date('2026-02-01T00:00:00.000Z'),
        },
      ]);
      const service = new PayrollPeriodsService(prisma as never);

      const periods = await service.listByRestaurant('restaurant-1', new Date('2026-01-20T00:00:00.000Z'));

      expect(periods.map((p) => p.id)).toEqual(['period-2']);
    });

    it('excludes a period whose periodEnd exactly equals the coveringDate (end is exclusive)', async () => {
      const prisma = makePrismaStub([
        {
          id: 'period-1',
          restaurantId: 'restaurant-1',
          companyId: 'company-1',
          status: 'OPEN',
          periodStart: new Date('2026-01-01T00:00:00.000Z'),
          periodEnd: new Date('2026-01-15T00:00:00.000Z'),
        },
      ]);
      const service = new PayrollPeriodsService(prisma as never);

      const periods = await service.listByRestaurant('restaurant-1', new Date('2026-01-15T00:00:00.000Z'));

      expect(periods).toEqual([]);
    });
  });
});
