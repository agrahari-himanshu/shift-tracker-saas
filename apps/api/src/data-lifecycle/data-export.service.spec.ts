import { NotFoundException } from '@nestjs/common';
import { DataExportService } from './data-export.service';

/**
 * FDD/TDD §8.2 (2026-09-24 GDPR/CCPA revision) — export completeness against a seeded subject
 * (staff with shifts/timelogs/audit entries), per this repo's implementation-first convention.
 */
function makePrismaStub() {
  const staff: Record<string, any> = {};
  const shifts: any[] = [];
  const timeLogs: any[] = [];
  const auditLogs: any[] = [];
  const users: Record<string, any> = {};
  const memberships: any[] = [];
  const restaurantManagers: any[] = [];

  return {
    staff: { findUnique: jest.fn(async ({ where }: any) => staff[where.id] ?? null) },
    shift: { findMany: jest.fn(async ({ where }: any) => shifts.filter((s) => s.staffId === where.staffId)) },
    timeLog: {
      findMany: jest.fn(async ({ where }: any) => timeLogs.filter((t) => t.staffId === where.staffId)),
    },
    auditLog: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where.OR) {
          return auditLogs.filter((row) =>
            where.OR.some((clause: any) => {
              if (clause.entityId?.in) {
                return clause.entityType === row.entityType && clause.entityId.in.includes(row.entityId);
              }
              return clause.entityType === row.entityType && clause.entityId === row.entityId;
            }),
          );
        }
        return auditLogs.filter((row) => {
          if (where.actorUserId && row.actorUserId !== where.actorUserId) return false;
          if (where.companyId && row.companyId !== where.companyId) return false;
          return true;
        });
      }),
    },
    user: { findUnique: jest.fn(async ({ where }: any) => users[where.id] ?? null) },
    companyMembership: {
      findMany: jest.fn(async ({ where }: any) =>
        memberships.filter((m) => m.userId === where.userId && m.companyId === where.companyId),
      ),
    },
    restaurantManager: {
      findMany: jest.fn(async ({ where }: any) =>
        restaurantManagers.filter((m) => m.userId === where.userId && m.companyId === where.companyId),
      ),
    },
    __staff: staff,
    __shifts: shifts,
    __timeLogs: timeLogs,
    __auditLogs: auditLogs,
    __users: users,
    __memberships: memberships,
    __restaurantManagers: restaurantManagers,
  };
}

describe('DataExportService.exportStaff (FDD/TDD §8.2 — completeness against a seeded subject)', () => {
  it('bundles the staff row, every shift, every timelog, and every related audit entry', async () => {
    const prisma = makePrismaStub();
    prisma.__staff['staff-1'] = {
      id: 'staff-1',
      restaurantId: 'rest-1',
      companyId: 'company-1',
      name: 'Jane Doe',
      employmentDetails: { title: 'Server' },
      createdAt: new Date('2026-01-01'),
    };
    prisma.__shifts.push({ id: 'shift-1', staffId: 'staff-1', startTime: new Date(), endTime: new Date() });
    prisma.__timeLogs.push({ id: 'timelog-1', staffId: 'staff-1', clockInAt: new Date(), breaks: [] });
    prisma.__auditLogs.push(
      { id: 'audit-1', entityType: 'Staff', entityId: 'staff-1', action: 'staff.created', createdAt: new Date() },
      { id: 'audit-2', entityType: 'Shift', entityId: 'shift-1', action: 'shift.created', createdAt: new Date() },
      { id: 'audit-3', entityType: 'TimeLog', entityId: 'timelog-1', action: 'timelog.correction_applied', createdAt: new Date() },
      // Unrelated audit row for a different staff member — must NOT leak into this export.
      { id: 'audit-4', entityType: 'Staff', entityId: 'staff-2', action: 'staff.created', createdAt: new Date() },
    );

    const service = new DataExportService(prisma as any);
    const bundle = await service.exportStaff('staff-1');

    expect(bundle.staffId).toBe('staff-1');
    expect(bundle.name).toBe('Jane Doe');
    expect(bundle.shifts).toHaveLength(1);
    expect(bundle.shifts[0].id).toBe('shift-1');
    expect(bundle.timeLogs).toHaveLength(1);
    expect(bundle.timeLogs[0].id).toBe('timelog-1');
    expect(bundle.auditLogEntries.map((a: any) => a.id).sort()).toEqual(['audit-1', 'audit-2', 'audit-3']);
    expect(bundle.auditLogEntries.find((a: any) => a.id === 'audit-4')).toBeUndefined();
  });

  it('404s for an unknown staffId', async () => {
    const prisma = makePrismaStub();
    const service = new DataExportService(prisma as any);
    await expect(service.exportStaff('missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('DataExportService.exportUser (self-export, company-scoped)', () => {
  it('scopes memberships/restaurantManagerAssignments/auditLogEntries to the requesting company only', async () => {
    const prisma = makePrismaStub();
    prisma.__users['user-1'] = { id: 'user-1', email: 'jane@example.com', emailVerifiedAt: new Date(), createdAt: new Date() };
    prisma.__memberships.push(
      { userId: 'user-1', companyId: 'company-1', role: 'MANAGER', createdAt: new Date() },
      { userId: 'user-1', companyId: 'company-2', role: 'OWNER', createdAt: new Date() },
    );
    prisma.__restaurantManagers.push({ userId: 'user-1', companyId: 'company-1', restaurantId: 'rest-1', createdAt: new Date() });
    prisma.__auditLogs.push({ id: 'audit-a', actorUserId: 'user-1', companyId: 'company-1', action: 'staff.created', entityType: 'Staff', entityId: 's', createdAt: new Date() });
    prisma.__auditLogs.push({ id: 'audit-b', actorUserId: 'user-1', companyId: 'company-2', action: 'staff.created', entityType: 'Staff', entityId: 's2', createdAt: new Date() });

    const service = new DataExportService(prisma as any);
    const bundle = await service.exportUser('user-1', 'company-1');

    expect(bundle.memberships).toHaveLength(1);
    expect(bundle.memberships[0].companyId).toBe('company-1');
    expect(bundle.restaurantManagerAssignments).toHaveLength(1);
    expect(bundle.auditLogEntries.map((a: any) => a.id)).toEqual(['audit-a']);
  });
});
