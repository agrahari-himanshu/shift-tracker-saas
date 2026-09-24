import { of } from 'rxjs';
import { AuditLogInterceptor } from './audit-log.interceptor';
import { AuditMetadata } from './audit.decorator';

/**
 * TDD §8.3's 2026-09-24 revision note — the correction endpoint's `AuditLog.metadata.before`
 * snapshot must now also capture the prior `Break` rows, not just the `TimeLog` scalar fields.
 * `captureBefore` reads via `metadata.captureBeforeModel`'s Prisma delegate BEFORE the handler
 * runs; for `'timeLog'` specifically it must pass `include: { breaks: true }` so the snapshot
 * is the full recoverable pre-write state (§13.3).
 */
describe('AuditLogInterceptor — captureBefore includes prior Break rows for TimeLog (TDD §8.3, 2026-09-24)', () => {
  function makeContext(metadata: AuditMetadata, params: Record<string, string>, user: unknown = { userId: 'user-1', companyId: 'company-1' }) {
    const request: any = { params, user, body: { reason: 'fixing it' } };
    return {
      getHandler: () => ({}),
      switchToHttp: () => ({ getRequest: () => request }),
    } as any;
  }

  it('passes include: { breaks: true } when snapshotting a TimeLog before a correction', async () => {
    const priorBreaks = [{ id: 'break-1', timeLogId: 'timelog-1', breakStartAt: new Date('2026-09-24T12:00:00Z'), breakEndAt: new Date('2026-09-24T12:30:00Z') }];
    const beforeRow = {
      id: 'timelog-1',
      companyId: 'company-1',
      restaurantId: 'restaurant-1',
      clockInAt: new Date('2026-09-24T09:00:00Z'),
      clockOutAt: new Date('2026-09-24T17:00:00Z'),
      breaks: priorBreaks,
    };
    const findUnique = jest.fn(async () => beforeRow);
    const metadata: AuditMetadata = { action: 'timelog.corrected', entityType: 'TimeLog', captureBeforeModel: 'timeLog' };
    const reflector = { get: jest.fn(() => metadata) };
    const auditLogService = { record: jest.fn(async () => undefined) };
    const prisma = { timeLog: { findUnique } };

    const interceptor = new AuditLogInterceptor(reflector as any, auditLogService as any, prisma as any);

    const context = makeContext(metadata, { id: 'timelog-1' });
    const handler = { handle: () => of({ id: 'timelog-1', companyId: 'company-1', restaurantId: 'restaurant-1', breaks: [] }) };

    await new Promise((resolve) => {
      interceptor.intercept(context, handler as any).subscribe({ next: resolve });
    });

    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'timelog-1' }, include: { breaks: true } });
    expect(auditLogService.record).toHaveBeenCalledTimes(1);
    const recordedInput = (auditLogService.record as jest.Mock).mock.calls[0]?.[0];
    expect(recordedInput.metadata.before).toEqual(beforeRow);
    expect(recordedInput.metadata.before.breaks).toEqual(priorBreaks);
  });

  it('does not pass an include clause for a model other than timeLog', async () => {
    const findUnique = jest.fn(async () => ({ id: 'staff-1', companyId: 'company-1' }));
    const reflector = { get: jest.fn() };
    const auditLogService = { record: jest.fn(async () => undefined) };
    const prisma = { staff: { findUnique } };

    const metadata = { action: 'staff.updated', entityType: 'Staff', captureBeforeModel: 'staff' } as unknown as AuditMetadata;
    reflector.get.mockReturnValue(metadata);
    const interceptor = new AuditLogInterceptor(reflector as any, auditLogService as any, prisma as any);

    const context = makeContext(metadata, { id: 'staff-1' });
    const handler = { handle: () => of({ id: 'staff-1', companyId: 'company-1' }) };

    await new Promise((resolve) => {
      interceptor.intercept(context, handler as any).subscribe({ next: resolve });
    });

    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'staff-1' } });
  });
});
