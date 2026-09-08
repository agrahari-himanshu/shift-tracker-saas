import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';

/**
 * TDD §3/§5 — Shift CRUD e2e tests.
 * Verifies: create/list/get/update/delete for source=MANUAL shifts, staffId must belong to the
 * restaurant, endTime > startTime is enforced, cross-restaurant/cross-company access 404s
 * (never 403), and every write is audited (TDD §13.3).
 */
describe('shifts (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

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
    return { accessToken: res.body.accessToken as string, companyId: decoded.companyId as string };
  }

  async function createRestaurant(accessToken: string, name = 'Main Location') {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    return res.body.id as string;
  }

  async function createStaff(accessToken: string, restaurantId: string, name = 'Staffer', pin = '1234') {
    const res = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/staff`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, pin })
      .expect(201);
    return res.body.id as string;
  }

  describe('POST /restaurants/:restaurantId/shifts', () => {
    it('creates a MANUAL shift for a staff member of this restaurant', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffId = await createStaff(owner.accessToken, restaurantId);

      const res = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId, startTime: '2026-09-10T09:00:00.000Z', endTime: '2026-09-10T17:00:00.000Z' })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.staffId).toBe(staffId);
      expect(res.body.restaurantId).toBe(restaurantId);
      expect(res.body.source).toBe('MANUAL');

      const auditRows = await prisma.auditLog.findMany({ where: { entityType: 'Shift', action: 'shift.created' } });
      expect(auditRows).toHaveLength(1);
      expect(auditRows[0].entityId).toBe(res.body.id);
    });

    it('rejects endTime <= startTime (400)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffId = await createStaff(owner.accessToken, restaurantId);

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId, startTime: '2026-09-10T17:00:00.000Z', endTime: '2026-09-10T09:00:00.000Z' })
        .expect(400);
    });

    it('rejects a staffId that belongs to a different restaurant (400)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');
      const staffFromOtherRestaurant = await createStaff(owner.accessToken, restaurantId2);

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId: staffFromOtherRestaurant, startTime: '2026-09-10T09:00:00.000Z', endTime: '2026-09-10T17:00:00.000Z' })
        .expect(400);
    });

    it('rejects companyId/restaurantId injected in the body (ValidationPipe forbidNonWhitelisted)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffId = await createStaff(owner.accessToken, restaurantId);

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          staffId,
          startTime: '2026-09-10T09:00:00.000Z',
          endTime: '2026-09-10T17:00:00.000Z',
          companyId: 'sneaky',
        })
        .expect(400);
    });
  });

  describe('GET /restaurants/:restaurantId/shifts', () => {
    it('lists only own-restaurant shifts', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');
      const staff1 = await createStaff(owner.accessToken, restaurantId1, 'Staff 1', '1111');
      const staff2 = await createStaff(owner.accessToken, restaurantId2, 'Staff 2', '2222');

      const shift1 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId: staff1, startTime: '2026-09-10T09:00:00.000Z', endTime: '2026-09-10T17:00:00.000Z' })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId2}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId: staff2, startTime: '2026-09-11T09:00:00.000Z', endTime: '2026-09-11T17:00:00.000Z' })
        .expect(201);

      const list = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId1}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(list.body).toHaveLength(1);
      expect(list.body[0].id).toBe(shift1.body.id);
    });

    it('404s (not 403) for a cross-tenant restaurant id', async () => {
      const ownerA = await signup('owner-a@example.com', 'Company A');
      const restaurantA = await createRestaurant(ownerA.accessToken);
      const ownerB = await signup('owner-b@example.com', 'Company B');

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantA}/shifts`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);
    });
  });

  describe('PATCH /restaurants/:restaurantId/shifts/:id', () => {
    it('updates shift times and is audited', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffId = await createStaff(owner.accessToken, restaurantId);

      const created = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId, startTime: '2026-09-10T09:00:00.000Z', endTime: '2026-09-10T17:00:00.000Z' })
        .expect(201);

      const updated = await request(app.getHttpServer())
        .patch(`/restaurants/${restaurantId}/shifts/${created.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ endTime: '2026-09-10T18:00:00.000Z' })
        .expect(200);

      expect(new Date(updated.body.endTime).toISOString()).toBe('2026-09-10T18:00:00.000Z');

      const auditRows = await prisma.auditLog.findMany({ where: { entityType: 'Shift', action: 'shift.updated' } });
      expect(auditRows).toHaveLength(1);
    });

    it('rejects cross-restaurant update with 404', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');
      const staffId = await createStaff(owner.accessToken, restaurantId1);

      const created = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId, startTime: '2026-09-10T09:00:00.000Z', endTime: '2026-09-10T17:00:00.000Z' })
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/restaurants/${restaurantId2}/shifts/${created.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ endTime: '2026-09-10T20:00:00.000Z' })
        .expect(404);
    });
  });

  describe('DELETE /restaurants/:restaurantId/shifts/:id', () => {
    it('soft-deletes a shift (204) and excludes it from the list', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffId = await createStaff(owner.accessToken, restaurantId);

      const created = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId, startTime: '2026-09-10T09:00:00.000Z', endTime: '2026-09-10T17:00:00.000Z' })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantId}/shifts/${created.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(204);

      const list = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);
      expect(list.body).toHaveLength(0);

      const auditRows = await prisma.auditLog.findMany({ where: { entityType: 'Shift', action: 'shift.deleted' } });
      expect(auditRows).toHaveLength(1);
    });
  });
});
