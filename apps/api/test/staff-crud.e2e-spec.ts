import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { runWithTenantContext } from '../src/common/tenant/tenant-context';
import * as bcrypt from 'bcrypt';

/**
 * TDD §15 & §17a — Phase 2: Staff CRUD e2e tests with PIN hashing verification
 * Verifies:
 * - Staff creation with PIN (bcrypt hash differs from input)
 * - PIN hashing: verify backend hash differs from input (bcrypt is random per call)
 * - Staff read (same restaurant returns data, cross-restaurant returns 404)
 * - Staff update (PIN re-hash, weeklyHourCap changes)
 * - Staff delete
 * - PIN input plaintext, stored as bcrypt hash (cost-8 per TDD §6)
 * - Cross-restaurant staff isolation (tenant scoping)
 */
describe('staff-crud (e2e)', () => {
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
    return {
      accessToken: res.body.accessToken as string,
      companyId: decoded.companyId as string,
    };
  }

  async function createRestaurant(accessToken: string, name: string) {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name,
        address: '123 Main St',
        timezone: 'America/New_York',
      });
    return res.body.id;
  }

  describe('POST /staff', () => {
    it('creates staff with PIN (bcrypt hash differs from plaintext input)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const plainPin = '1234';
      const res = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: plainPin,
          weeklyHourCap: 40,
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe('John Doe');
      expect(res.body.restaurantId).toBe(restaurantId);
      expect(res.body.weeklyHourCap).toBe(40);
      // Response must never contain pinHash
      expect(res.body.pinHash).toBeUndefined();
      expect(res.body.pin).toBeUndefined();

      // Verify hash was stored and differs from plaintext
      const staff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: res.body.id } }),
      );
      expect(staff?.pinHash).toBeDefined();
      expect(staff?.pinHash).not.toBe(plainPin);

      // Verify PIN can be verified with bcrypt.compare
      const isValid = await bcrypt.compare(plainPin, staff!.pinHash);
      expect(isValid).toBe(true);

      // Verify PIN is per-restaurant: same PIN in different restaurant is allowed
      const restaurant2Id = await createRestaurant(owner.accessToken, 'Restaurant 2');
      const res2 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurant2Id}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Jane Doe',
          pin: plainPin, // same PIN, different restaurant
        })
        .expect(201);

      expect(res2.body.id).not.toBe(res.body.id);
    });

    it('bcrypt hash is random: same PIN hashed twice produces different hashes', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const plainPin = '5678';

      const res1 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 1', pin: plainPin })
        .expect(201);

      const res2 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 2', pin: plainPin })
        .expect(201);

      const staff1 = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: res1.body.id } }),
      );
      const staff2 = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: res2.body.id } }),
      );

      // Same PIN but different hashes (bcrypt randomness)
      expect(staff1?.pinHash).not.toBe(staff2?.pinHash);
      // But both verify against the same plaintext
      expect(await bcrypt.compare(plainPin, staff1!.pinHash)).toBe(true);
      expect(await bcrypt.compare(plainPin, staff2!.pinHash)).toBe(true);
    });

    it('rejects staff creation without PIN (400)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'John Doe' })
        .expect(400);
    });

    it('creates staff with optional weeklyHourCap (null if not provided)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const res = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      expect(res.body.weeklyHourCap).toBeNull();

      const staff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: res.body.id } }),
      );
      expect(staff?.weeklyHourCap).toBeNull();
    });
  });

  describe('GET /staff/:id', () => {
    it('reads own restaurant staff (200)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
          weeklyHourCap: 40,
        })
        .expect(201);

      const getRes = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/staff/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(getRes.body.id).toBe(createRes.body.id);
      expect(getRes.body.name).toBe('John Doe');
      expect(getRes.body.pinHash).toBeUndefined();
    });

    it('returns 404 when reading cross-restaurant staff', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId2}/staff/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(404);
    });

    it('returns 404 when reading cross-company staff', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const restaurantA = await createRestaurant(ownerA.accessToken, 'Restaurant A');
      await createRestaurant(ownerB.accessToken, 'Restaurant B'); // Different company

      const staffA = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantA}/staff`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      // Attempt to read with B's token should fail
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantA}/staff/${staffA.body.id}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);
    });
  });

  describe('PATCH /staff/:id', () => {
    it('updates staff fields (PIN re-hashed, weeklyHourCap changed)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
          weeklyHourCap: 40,
        })
        .expect(201);

      const originalStaff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: createRes.body.id } }),
      );

      const newPin = '5678';
      const updateRes = await request(app.getHttpServer())
        .patch(`/restaurants/${restaurantId}/staff/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Jane Doe',
          pin: newPin,
          weeklyHourCap: 45,
        })
        .expect(200);

      expect(updateRes.body.name).toBe('Jane Doe');
      expect(updateRes.body.weeklyHourCap).toBe(45);
      expect(updateRes.body.pinHash).toBeUndefined();

      const updatedStaff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: createRes.body.id } }),
      );

      // Verify PIN was re-hashed (new hash differs from original)
      expect(updatedStaff?.pinHash).not.toBe(originalStaff?.pinHash);
      // Verify new PIN validates
      const isValid = await bcrypt.compare(newPin, updatedStaff!.pinHash);
      expect(isValid).toBe(true);
      // Verify old PIN no longer validates
      const isOldValid = await bcrypt.compare('1234', updatedStaff!.pinHash);
      expect(isOldValid).toBe(false);
    });

    it('rejects cross-restaurant update with 404', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/restaurants/${restaurantId2}/staff/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Hijacked' })
        .expect(404);

      // Verify original name unchanged
      const staff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: createRes.body.id } }),
      );
      expect(staff?.name).toBe('John Doe');
    });
  });

  describe('DELETE /staff/:id', () => {
    it('soft-deletes staff (204)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantId}/staff/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(204);

      // Verify soft-deleted
      const staff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: createRes.body.id } }),
      );
      expect(staff?.isDeleted).toBe(true);
    });

    it('rejects cross-restaurant delete with 404', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantId2}/staff/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(404);

      // Verify staff still exists and not deleted
      const staff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: createRes.body.id } }),
      );
      expect(staff?.isDeleted).toBe(false);
    });
  });

  describe('GET /restaurants/:restaurantId/staff (list)', () => {
    it('lists only own restaurant staff', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const staff1 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 1', pin: '1111' })
        .expect(201);

      const staff2 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId1}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 2', pin: '2222' })
        .expect(201);

      const staff3 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId2}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 3', pin: '3333' })
        .expect(201);

      const listR1 = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId1}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(listR1.body).toHaveLength(2);
      expect(listR1.body.map((s: any) => s.id)).toContain(staff1.body.id);
      expect(listR1.body.map((s: any) => s.id)).toContain(staff2.body.id);
      expect(listR1.body.map((s: any) => s.id)).not.toContain(staff3.body.id);

      const listR2 = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId2}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(listR2.body).toHaveLength(1);
      expect(listR2.body[0].id).toBe(staff3.body.id);
    });

    it('never exposes pinHash in list response', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 1', pin: '1111' })
        .expect(201);

      const listRes = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(listRes.body).toHaveLength(1);
      expect(listRes.body[0].pinHash).toBeUndefined();
      expect(listRes.body[0].pin).toBeUndefined();
    });
  });
});
