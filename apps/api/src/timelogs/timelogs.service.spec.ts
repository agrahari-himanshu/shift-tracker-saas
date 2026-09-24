import { TimeLogsService } from './timelogs.service';
import { PayrollPeriodLockedException } from '@shift-tracker/exceptions';

/**
 * TDD §8.3 (2026-09-24 revision note) — unit coverage for `correct()`'s payroll-period
 * lock-check guard clause: a correction against a `TimeLog` whose `clockInAt` falls inside a
 * `LOCKED` `PayrollPeriod` for that restaurant must be refused (409, `PayrollPeriodLockedException`)
 * before any of `correct()`'s existing logic runs. `OPEN` and "no covering period at all" must
 * both still succeed — this is the fail-closed default (only `LOCKED` blocks), not "any period
 * present blocks."
 */
describe('TimeLogsService.correct — payroll period lock-check guard (TDD §8.3)', () => {
  const restaurantId = 'restaurant-1';
  const companyId = 'company-1';
  const timeLogId = 'timelog-1';
  const clockInAt = new Date('2026-01-05T09:00:00.000Z');

  function makeExistingTimeLog() {
    return {
      id: timeLogId,
      restaurantId,
      companyId,
      staffId: 'staff-1',
      clockInAt,
      clockOutAt: null,
      breaks: [],
      breakMinutes: null,
      paidMinutes: null,
      adjustmentPolicySnapshot: null,
      autoClosedAt: null,
    };
  }

  function makeService(payrollPeriodRow: Record<string, unknown> | null) {
    const existingTimeLog = makeExistingTimeLog();

    const txBreak = {
      deleteMany: jest.fn(async () => ({ count: 0 })),
      createMany: jest.fn(async () => ({ count: 0 })),
      findMany: jest.fn(async () => []),
    };
    const txTimeLog = {
      update: jest.fn(async ({ data }: any) => ({ ...existingTimeLog, ...data, breaks: [] })),
    };

    const prisma = {
      timeLog: {
        findUnique: jest.fn(async () => existingTimeLog),
      },
      payrollPeriod: {
        findFirst: jest.fn(async ({ where }: any) => {
          if (!payrollPeriodRow) return null;
          if (where.status && payrollPeriodRow.status !== where.status) return null;
          return payrollPeriodRow;
        }),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({ break: txBreak, timeLog: txTimeLog }),
      ),
    };

    const policyResolver = { resolve: jest.fn(async () => null) };
    const eventEmitter = { emit: jest.fn() };
    const auditLogService = {};
    const restaurantsService = {};
    const weeklyHourCapService = {};

    const service = new TimeLogsService(
      prisma as never,
      policyResolver as never,
      eventEmitter as never,
      auditLogService as never,
      restaurantsService as never,
      weeklyHourCapService as never,
    );

    return { service, prisma, txTimeLog };
  }

  it('succeeds when no PayrollPeriod covers the TimeLog\'s clockInAt', async () => {
    const { service, prisma } = makeService(null);

    await expect(service.correct(timeLogId, { clockOutAt: '2026-01-05T17:00:00.000Z' } as never)).resolves.toBeDefined();
    expect(prisma.payrollPeriod.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ restaurantId, status: 'LOCKED' }),
      }),
    );
  });

  it('succeeds when the covering PayrollPeriod is OPEN', async () => {
    const { service } = makeService({ id: 'period-1', status: 'OPEN' });

    await expect(service.correct(timeLogId, { clockOutAt: '2026-01-05T17:00:00.000Z' } as never)).resolves.toBeDefined();
  });

  it('refuses with PayrollPeriodLockedException (409) when the covering PayrollPeriod is LOCKED', async () => {
    const { service, txTimeLog } = makeService({ id: 'period-1', status: 'LOCKED' });

    await expect(service.correct(timeLogId, { clockOutAt: '2026-01-05T17:00:00.000Z' } as never)).rejects.toBeInstanceOf(
      PayrollPeriodLockedException,
    );
    // The guard must gate BEFORE any write — no transaction/update should ever run.
    expect(txTimeLog.update).not.toHaveBeenCalled();
  });

  it('the LOCKED refusal is an HTTP 409', async () => {
    const { service } = makeService({ id: 'period-1', status: 'LOCKED' });

    try {
      await service.correct(timeLogId, { clockOutAt: '2026-01-05T17:00:00.000Z' } as never);
      fail('expected correct() to throw');
    } catch (error) {
      expect((error as PayrollPeriodLockedException).getStatus()).toBe(409);
    }
  });
});
