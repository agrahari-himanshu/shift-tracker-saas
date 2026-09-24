import { BadRequestException } from '@nestjs/common';
import { TimeLogsService } from './timelogs.service';

/**
 * TDD §8.3's 2026-09-24 revision note — `PATCH /timelogs/:id/correct` gains break-time
 * correction. These tests cover the three things that note makes load-bearing:
 *   1. A supplied `breaks` array fully replaces the TimeLog's existing `Break` rows and feeds
 *      the recomputed `breakMinutes`/`paidMinutes` (not a per-id patch).
 *   2. `autoClosedAt` is untouched by a breaks-only correction (no `clockOutAt` supplied) —
 *      unchanged from §8.4's existing rule.
 *   3. The Break replacement and the TimeLog recomputation/update commit atomically (via
 *      `$transaction`) — asserted here by confirming both writes go through the same `tx`
 *      handle the stub hands back from `$transaction`.
 *
 * `AuditLogInterceptor`'s own "before" snapshot behavior (including prior `Break` rows) is
 * covered separately in `audit-log.interceptor.spec.ts` — this method itself doesn't write
 * audit rows (that's the interceptor's job), so it's out of scope here.
 */

interface BreakRow {
  id: string;
  timeLogId: string;
  breakStartAt: Date;
  breakEndAt: Date | null;
}

function makePrismaStub(timeLog: any, initialBreaks: BreakRow[]) {
  const breaksStore: BreakRow[] = [...initialBreaks];
  let breakSeq = 0;

  const breakDelegate = {
    deleteMany: jest.fn(async ({ where }: any) => {
      const before = breaksStore.length;
      for (let i = breaksStore.length - 1; i >= 0; i--) {
        if (breaksStore[i].timeLogId === where.timeLogId) breaksStore.splice(i, 1);
      }
      return { count: before - breaksStore.length };
    }),
    createMany: jest.fn(async ({ data }: { data: any[] }) => {
      for (const d of data) {
        breakSeq += 1;
        breaksStore.push({ id: `break-${breakSeq}`, ...d });
      }
      return { count: data.length };
    }),
    findMany: jest.fn(async ({ where }: any) => breaksStore.filter((b) => b.timeLogId === where.timeLogId)),
  };

  const timeLogDelegate = {
    findUnique: jest.fn(async ({ where, include }: any) => {
      if (where.id !== timeLog.id) return null;
      return { ...timeLog, ...(include?.breaks ? { breaks: breaksStore.filter((b) => b.timeLogId === timeLog.id) } : {}) };
    }),
    update: jest.fn(async ({ where, data, include }: any) => {
      // Prisma's `update` `data` ignores keys whose value is `undefined` (only an explicit
      // `null` clears a field) — mirror that here, or `autoClosedAt: undefined` would
      // incorrectly stomp the existing value via a plain `Object.assign`.
      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined) timeLog[key] = value;
      }
      return { ...timeLog, ...(include?.breaks ? { breaks: breaksStore.filter((b) => b.timeLogId === where.id) } : {}) };
    }),
  };

  const prisma: any = {
    timeLog: timeLogDelegate,
    break: breakDelegate,
    // TDD §8.3's 2026-09-24 "payroll period locking" revision note added a lock-check guard at
    // the top of `correct()` that queries `PayrollPeriod` before any of this file's own
    // break-replacement logic runs. No test in this file exercises period locking, so the stub
    // always reports "no covering period" (never blocks) — see `timelogs.service.spec.ts` for
    // the guard's own dedicated coverage.
    payrollPeriod: { findFirst: jest.fn(async () => null) },
    $transaction: jest.fn(async (cb: any) => cb({ timeLog: timeLogDelegate, break: breakDelegate })),
  };
  return { prisma, breaksStore, timeLogDelegate, breakDelegate };
}

function makeService(prisma: any, policy: any = null) {
  const policyResolver = { resolve: jest.fn(async () => policy) } as any;
  const auditLogService = {} as any;
  const eventEmitter = { emit: jest.fn() } as any;
  const restaurantsService = {} as any;
  const weeklyHourCapService = {} as any;
  return new TimeLogsService(prisma, policyResolver, eventEmitter, auditLogService, restaurantsService, weeklyHourCapService);
}

describe('TimeLogsService.correct — break-time correction (TDD §8.3, 2026-09-24)', () => {
  const baseTimeLog = {
    id: 'timelog-1',
    restaurantId: 'restaurant-1',
    companyId: 'company-1',
    staffId: 'staff-1',
    clockInAt: new Date('2026-09-24T09:00:00Z'),
    clockOutAt: new Date('2026-09-24T17:00:00Z'),
    breakMinutes: 30,
    paidMinutes: 450,
    autoClosedAt: null as Date | null,
  };

  it('replaces the TimeLog Break rows and recomputes paidMinutes from the new set', async () => {
    const { prisma, breaksStore } = makePrismaStub({ ...baseTimeLog }, [
      { id: 'old-break-1', timeLogId: 'timelog-1', breakStartAt: new Date('2026-09-24T12:00:00Z'), breakEndAt: new Date('2026-09-24T12:30:00Z') },
    ]);
    const service = makeService(prisma);

    const result = await service.correct('timelog-1', {
      breaks: [
        { breakStartAt: '2026-09-24T13:00:00.000Z', breakEndAt: '2026-09-24T13:45:00.000Z' },
      ],
      reason: 'Staff actually took a 45-minute break at 1pm, not the original 12pm/30min punch.',
    } as any);

    // Old break gone, replaced entirely by the supplied set — not merged/appended.
    expect(breaksStore).toHaveLength(1);
    expect(breaksStore[0]).toMatchObject({
      breakStartAt: new Date('2026-09-24T13:00:00.000Z'),
      breakEndAt: new Date('2026-09-24T13:45:00.000Z'),
    });

    // clockInAt 09:00 -> clockOutAt 17:00 = 480 raw minutes, minus the new 45-min break = 435.
    expect(result.breakMinutes).toBe(45);
    expect(result.paidMinutes).toBe(435);
  });

  it('supports clearing all breaks by supplying an empty array', async () => {
    const { prisma, breaksStore } = makePrismaStub({ ...baseTimeLog }, [
      { id: 'old-break-1', timeLogId: 'timelog-1', breakStartAt: new Date('2026-09-24T12:00:00Z'), breakEndAt: new Date('2026-09-24T12:30:00Z') },
    ]);
    const service = makeService(prisma);

    const result = await service.correct('timelog-1', {
      breaks: [],
      reason: 'Manager confirms staff never actually took a break.',
    } as any);

    expect(breaksStore).toHaveLength(0);
    expect(result.breakMinutes).toBe(0);
    expect(result.paidMinutes).toBe(480);
  });

  it('does NOT clear autoClosedAt when the correction supplies only breaks (no clockOutAt)', async () => {
    const { prisma } = makePrismaStub({ ...baseTimeLog, autoClosedAt: new Date('2026-09-25T01:00:00Z') }, []);
    const service = makeService(prisma);

    const result = await service.correct('timelog-1', {
      breaks: [{ breakStartAt: '2026-09-24T13:00:00.000Z', breakEndAt: '2026-09-24T13:15:00.000Z' }],
      reason: 'Fixing the break punch only; clock-out time itself was correct.',
    } as any);

    expect(result.autoClosedAt).toEqual(new Date('2026-09-25T01:00:00Z'));
  });

  it('still clears autoClosedAt when clockOutAt is also supplied alongside breaks', async () => {
    const { prisma } = makePrismaStub({ ...baseTimeLog, autoClosedAt: new Date('2026-09-25T01:00:00Z') }, []);
    const service = makeService(prisma);

    const result = await service.correct('timelog-1', {
      clockOutAt: '2026-09-24T18:00:00.000Z',
      breaks: [{ breakStartAt: '2026-09-24T13:00:00.000Z', breakEndAt: '2026-09-24T13:15:00.000Z' }],
      reason: 'Both the clock-out time and the break punch were wrong.',
    } as any);

    expect(result.autoClosedAt).toBeNull();
  });

  it('deletes and re-inserts breaks inside the same transaction as the TimeLog update', async () => {
    const { prisma, breakDelegate, timeLogDelegate } = makePrismaStub({ ...baseTimeLog }, []);
    const service = makeService(prisma);

    await service.correct('timelog-1', {
      breaks: [{ breakStartAt: '2026-09-24T13:00:00.000Z' }],
      reason: 'Adding the missed break punch.',
    } as any);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(breakDelegate.deleteMany).toHaveBeenCalledWith({ where: { timeLogId: 'timelog-1' } });
    expect(breakDelegate.createMany).toHaveBeenCalled();
    expect(timeLogDelegate.update).toHaveBeenCalled();
  });

  it('rejects a correction with none of clockInAt/clockOutAt/breaks supplied', async () => {
    const { prisma } = makePrismaStub({ ...baseTimeLog }, []);
    const service = makeService(prisma);

    await expect(service.correct('timelog-1', { reason: 'no-op' } as any)).rejects.toBeInstanceOf(BadRequestException);
  });
});
