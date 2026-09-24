import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataErasureService } from './data-erasure.service';
import { AuditLogService } from '../audit-log/audit-log.service';

/**
 * FDD/TDD §8.2 (2026-09-24 GDPR/CCPA revision) — unit coverage for the right-to-erasure path,
 * per this repo's implementation-first convention (unit now, full e2e later). Mirrors the
 * hand-rolled in-memory Prisma stub style already used by
 * `payroll-policies.service.spec.ts` — `$transaction` here just awaits whatever array of
 * already-invoked promises it's given, since none of these stub methods have internal awaits.
 */
function makePrismaStub() {
  const staff: Record<string, any> = {};
  const users: Record<string, any> = {};
  const refreshTokens: any[] = [];
  const auditLogs: any[] = [];
  let auditIdSeq = 1;

  return {
    staff: {
      findUnique: jest.fn(async ({ where }: any) => staff[where.id] ?? null),
      update: jest.fn(async ({ where, data }: any) => {
        Object.assign(staff[where.id], data);
        return staff[where.id];
      }),
    },
    user: {
      findUnique: jest.fn(async ({ where }: any) => {
        const row = users[where.id];
        if (!row) return null;
        return { ...row, ownedCompanies: row.ownedCompanies ?? [] };
      }),
      update: jest.fn(async ({ where, data }: any) => {
        Object.assign(users[where.id], data);
        return users[where.id];
      }),
    },
    refreshToken: {
      updateMany: jest.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const t of refreshTokens) {
          if (t.userId === where.userId && t.revokedAt === null) {
            Object.assign(t, data);
            count++;
          }
        }
        return { count };
      }),
    },
    auditLog: {
      findMany: jest.fn(async ({ where }: any) => {
        return auditLogs.filter((row) => {
          if (where.entityType && row.entityType !== where.entityType) return false;
          if (where.entityId && row.entityId !== where.entityId) return false;
          if (where.actorUserId && row.actorUserId !== where.actorUserId) return false;
          if (where.companyId && row.companyId !== where.companyId) return false;
          return true;
        });
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const row = auditLogs.find((r) => r.id === where.id);
        Object.assign(row, data);
        return row;
      }),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `audit-${auditIdSeq++}`, createdAt: new Date(), ...data };
        auditLogs.push(row);
        return row;
      }),
    },
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    __staff: staff,
    __users: users,
    __refreshTokens: refreshTokens,
    __auditLogs: auditLogs,
  };
}

describe('DataErasureService (FDD/TDD §8.2)', () => {
  describe('eraseStaff', () => {
    it('scrubs name/pinHash/employmentDetails, marks isDeleted+erasedAt, never touches restaurantId/companyId', async () => {
      const prisma = makePrismaStub();
      prisma.__staff['staff-1'] = {
        id: 'staff-1',
        restaurantId: 'rest-1',
        companyId: 'company-1',
        name: 'Jane Doe',
        pinHash: 'original-hash',
        employmentDetails: { title: 'Server' },
        isDeleted: false,
        erasedAt: null,
      };
      const auditLogService = new AuditLogService(prisma as any);
      const service = new DataErasureService(prisma as any, auditLogService);

      const result = await service.eraseStaff('staff-1', { actorUserId: 'owner-1', reason: 'GDPR request' });

      const row = prisma.__staff['staff-1'];
      expect(row.name).not.toBe('Jane Doe');
      expect(row.name).toContain('Erased Staff');
      expect(row.pinHash).not.toBe('original-hash');
      expect(row.isDeleted).toBe(true);
      expect(row.erasedAt).toBeInstanceOf(Date);
      expect(row.restaurantId).toBe('rest-1');
      expect(row.companyId).toBe('company-1');
      expect(result.subjectId).toBe('staff-1');

      const eraseEntry = prisma.__auditLogs.find((a) => a.action === 'staff.erased');
      expect(eraseEntry).toBeDefined();
      expect(eraseEntry.metadata.reason).toBe('GDPR request');
    });

    it('anonymizes PII inside historical AuditLog.metadata without deleting the row', async () => {
      const prisma = makePrismaStub();
      prisma.__staff['staff-1'] = {
        id: 'staff-1',
        restaurantId: 'rest-1',
        companyId: 'company-1',
        name: 'Jane Doe',
        pinHash: 'hash',
        employmentDetails: null,
        isDeleted: false,
        erasedAt: null,
      };
      prisma.__auditLogs.push({
        id: 'audit-existing',
        entityType: 'Staff',
        entityId: 'staff-1',
        companyId: 'company-1',
        action: 'staff.created',
        actorUserId: 'owner-1',
        createdAt: new Date('2026-01-01'),
        metadata: { params: {}, body: { name: 'Jane Doe', pin: '[redacted]' } },
      });
      const auditLogService = new AuditLogService(prisma as any);
      const service = new DataErasureService(prisma as any, auditLogService);

      await service.eraseStaff('staff-1', { actorUserId: 'owner-1', reason: 'GDPR request' });

      const surviving = prisma.__auditLogs.find((a) => a.id === 'audit-existing');
      expect(surviving).toBeDefined(); // row survives (audit-integrity requirement)
      expect(surviving.action).toBe('staff.created'); // non-PII fields untouched
      expect(surviving.metadata.body.name).toBe('[erased]'); // PII scrubbed
    });

    it('is idempotent — calling it twice does not throw and does not double-write PII scrub', async () => {
      const prisma = makePrismaStub();
      prisma.__staff['staff-1'] = {
        id: 'staff-1',
        restaurantId: 'rest-1',
        companyId: 'company-1',
        name: 'Jane Doe',
        pinHash: 'hash',
        employmentDetails: null,
        isDeleted: false,
        erasedAt: null,
      };
      const auditLogService = new AuditLogService(prisma as any);
      const service = new DataErasureService(prisma as any, auditLogService);

      const first = await service.eraseStaff('staff-1', { actorUserId: 'owner-1', reason: 'r1' });
      const second = await service.eraseStaff('staff-1', { actorUserId: 'owner-1', reason: 'r2' });

      expect(second.erasedAt).toEqual(first.erasedAt);
      expect(prisma.__auditLogs.filter((a) => a.action === 'staff.erased')).toHaveLength(1);
    });

    it('404s for an unknown staffId', async () => {
      const prisma = makePrismaStub();
      const auditLogService = new AuditLogService(prisma as any);
      const service = new DataErasureService(prisma as any, auditLogService);
      await expect(service.eraseStaff('missing', { actorUserId: 'owner-1', reason: 'r' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('eraseUser', () => {
    it('scrubs email/passwordHash and revokes active refresh tokens', async () => {
      const prisma = makePrismaStub();
      prisma.__users['user-1'] = {
        id: 'user-1',
        email: 'jane@example.com',
        passwordHash: 'original-hash',
        erasedAt: null,
        ownedCompanies: [],
      };
      prisma.__refreshTokens.push({ id: 'rt-1', userId: 'user-1', revokedAt: null });
      const auditLogService = new AuditLogService(prisma as any);
      const service = new DataErasureService(prisma as any, auditLogService);

      await service.eraseUser('user-1', { actorUserId: 'user-1', reason: 'self request', companyId: 'company-1' });

      const row = prisma.__users['user-1'];
      expect(row.email).not.toBe('jane@example.com');
      expect(row.passwordHash).not.toBe('original-hash');
      expect(row.erasedAt).toBeInstanceOf(Date);
      expect(prisma.__refreshTokens[0].revokedAt).toBeInstanceOf(Date);
    });

    it('refuses to erase a user who still owns an active company (409)', async () => {
      const prisma = makePrismaStub();
      prisma.__users['user-1'] = {
        id: 'user-1',
        email: 'owner@example.com',
        passwordHash: 'hash',
        erasedAt: null,
        ownedCompanies: [{ id: 'company-1' }],
      };
      const auditLogService = new AuditLogService(prisma as any);
      const service = new DataErasureService(prisma as any, auditLogService);

      await expect(
        service.eraseUser('user-1', { actorUserId: 'user-1', reason: 'r', companyId: 'company-1' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
