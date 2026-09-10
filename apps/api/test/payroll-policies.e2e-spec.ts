import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { runWithTenantContext } from '../src/common/tenant/tenant-context';

/**
 * TDD §8.2/§5/§15 — `payroll-policies` module: CRUD/settings for `PayrollAdjustmentPolicy`
 * only. Resolution order (Restaurant overrides Company entirely) and the actual computation
 * formula are `timelogs`' responsibility and are NOT re-tested here — this suite only proves
 * the storage/authorization/audit contract this module owns.
 */
describe('payroll-policies (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const validPolicy = {
    roundingIncrementMinutes: 15,
    roundingDirection: 'NEAREST',
    gracePeriodMinutes: 5,
    autoDeductBreakMinutes: 30,
    autoDeductBreakThresholdMinutes: 360,
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  async function signup(email: string, companyName: string) {
    const res = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email, password: 'password-123456', companyName });
    const decoded = JSON.parse(Buffer.from(res.body.accessToken.split('.')[1], 'base64').toString());
    return { accessToken: res.body.accessToken as string, companyId: decoded.companyId as string, userId: decoded.sub as string };
  }

  async function createRestaurant(accessToken: string, name = 'Main Location') {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    return res.body.id as string;
  }

  describe('GET/PUT /companies/:id/payroll-policy', () => {
    it('404s when no COMPANY-scope policy has been configured yet', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      await request(app.getHttpServer())
        .get(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(404);
    });

    it('OWNER can PUT a new policy and read it back; write is audited', async () => {
      const owner = await signup('owner@example.com', 'Company A');

      const putRes = await request(app.getHttpServer())
        .put(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send(validPolicy)
        .expect(200);

      expect(putRes.body.scope).toBe('COMPANY');
      expect(putRes.body.companyId).toBe(owner.companyId);
      expect(putRes.body.restaurantId).toBeNull();
      expect(putRes.body.roundingIncrementMinutes).toBe(15);

      const getRes = await request(app.getHttpServer())
        .get(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);
      expect(getRes.body.id).toBe(putRes.body.id);

      const auditRows = await prisma.auditLog.findMany({
        where: { entityType: 'PayrollAdjustmentPolicy', action: 'payroll_adjustment_policy.updated' },
      });
      expect(auditRows).toHaveLength(1);
    });

    it('a second PUT updates the same row in place rather than creating a second one', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const first = await request(app.getHttpServer())
        .put(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send(validPolicy)
        .expect(200);

      const second = await request(app.getHttpServer())
        .put(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ ...validPolicy, roundingIncrementMinutes: 30 })
        .expect(200);

      expect(second.body.id).toBe(first.body.id);
      expect(second.body.roundingIncrementMinutes).toBe(30);

      const rows = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.payrollAdjustmentPolicy.findMany({ where: { companyId: owner.companyId, scope: 'COMPANY' } }),
      );
      expect(rows).toHaveLength(1);
    });

    it('rejects an invalid roundingDirection (whitelist validation)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      await request(app.getHttpServer())
        .put(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ ...validPolicy, roundingDirection: 'SIDEWAYS' })
        .expect(400);
    });

    it('rejects a client-supplied companyId in the body (forbidNonWhitelisted)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      await request(app.getHttpServer())
        .put(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ ...validPolicy, companyId: 'some-other-company' })
        .expect(400);
    });

    it("404s (never 403) for a different company's id, even though the caller is an OWNER", async () => {
      const ownerA = await signup('owner-a@example.com', 'Company A');
      const ownerB = await signup('owner-b@example.com', 'Company B');

      await request(app.getHttpServer())
        .get(`/companies/${ownerB.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .expect(404);

      await request(app.getHttpServer())
        .put(`/companies/${ownerB.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send(validPolicy)
        .expect(404);
    });
  });

  describe('GET/PUT /restaurants/:id/payroll-policy', () => {
    it('OWNER can PUT a RESTAURANT-scope policy independent of any COMPANY-scope policy', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);

      await request(app.getHttpServer())
        .put(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send(validPolicy)
        .expect(200);

      const restaurantPut = await request(app.getHttpServer())
        .put(`/restaurants/${restaurantId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ ...validPolicy, roundingDirection: 'UP', autoDeductBreakThresholdMinutes: null })
        .expect(200);

      expect(restaurantPut.body.scope).toBe('RESTAURANT');
      expect(restaurantPut.body.restaurantId).toBe(restaurantId);
      expect(restaurantPut.body.roundingDirection).toBe('UP');
      expect(restaurantPut.body.autoDeductBreakThresholdMinutes).toBeNull();

      // Company-scope row is untouched — restaurant overrides entirely, it does not merge into
      // or mutate the company row (TDD §8.2).
      const companyRow = await request(app.getHttpServer())
        .get(`/companies/${owner.companyId}/payroll-policy`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);
      expect(companyRow.body.roundingDirection).toBe('NEAREST');
    });

    it("404s for a cross-tenant restaurant id (never 403)", async () => {
      const ownerA = await signup('owner-a@example.com', 'Company A');
      const ownerB = await signup('owner-b@example.com', 'Company B');
      const restaurantB = await createRestaurant(ownerB.accessToken);

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantB}/payroll-policy`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .expect(404);

      await request(app.getHttpServer())
        .put(`/restaurants/${restaurantB}/payroll-policy`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send(validPolicy)
        .expect(404);
    });
  });
});
