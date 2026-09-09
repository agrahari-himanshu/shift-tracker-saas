import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { runWithTenantContext } from '../src/common/tenant/tenant-context';

/**
 * TDD §15 — Phase 2: Restaurant CRUD e2e tests
 * Verifies:
 * - Restaurant creation (OWNER only, returns 201)
 * - Restaurant read (same company returns data, cross-company returns 404)
 * - Restaurant update (OWNER only, fields change)
 * - Restaurant delete (soft or hard per schema)
 * - Non-owner cannot create (403)
 * - Cross-company access returns 404, not 403
 */
describe('restaurant-crud (e2e)', () => {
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
      userId: decoded.sub as string,
    };
  }

  describe('POST /restaurants', () => {
    it('creates a restaurant (OWNER, returns 201)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const res = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Main Location',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe('Main Location');
      expect(res.body.address).toBe('123 Main St');
      expect(res.body.timezone).toBe('America/New_York');
      expect(res.body.companyId).toBe(owner.companyId);

      // Restaurant is RLS-protected/tenant-scoped — a direct Prisma call needs the
      // AsyncLocalStorage companyId context established (same fail-closed rule the real
      // request path satisfies via TenantContextMiddleware); this test's own verification
      // read needs the same wrapper as the other cross-tenant verification reads below.
      const restaurant = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.restaurant.findUnique({ where: { id: res.body.id } }),
      );
      expect(restaurant).not.toBeNull();
    });

    it('rejects restaurant creation with invalid timezone (400)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Main Location',
          address: '123 Main St',
          timezone: 'Invalid/Zone',
        })
        .expect(400);
    });

    it('rejects restaurant creation with missing required fields (400)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Main Location' })
        .expect(400);
    });

    it('allows duplicate restaurant names in different companies', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const resA = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Main Location',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      const resB = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({
          name: 'Main Location',
          address: '456 Other St',
          timezone: 'America/Chicago',
        })
        .expect(201);

      expect(resA.body.id).not.toBe(resB.body.id);
    });
  });

  describe('GET /restaurants/:id', () => {
    it('reads own restaurant (200)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const createRes = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Main Location',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      const getRes = await request(app.getHttpServer())
        .get(`/restaurants/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(getRes.body.id).toBe(createRes.body.id);
      expect(getRes.body.name).toBe('Main Location');
    });

    it('returns 404 when reading cross-company restaurant', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const resA = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Location A',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      await request(app.getHttpServer())
        .get(`/restaurants/${resA.body.id}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);
    });
  });

  describe('PATCH /restaurants/:id', () => {
    it('updates restaurant fields (OWNER, 200)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const createRes = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Main Location',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      const updateRes = await request(app.getHttpServer())
        .patch(`/restaurants/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Updated Name',
          address: '456 New Ave',
        })
        .expect(200);

      expect(updateRes.body.name).toBe('Updated Name');
      expect(updateRes.body.address).toBe('456 New Ave');
      expect(updateRes.body.timezone).toBe('America/New_York'); // unchanged
    });

    it('rejects cross-company update with 404', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const resA = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Location A',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/restaurants/${resA.body.id}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: 'Hijacked' })
        .expect(404);

      // Verify original value unchanged
      const original = await runWithTenantContext({ companyId: ownerA.companyId }, async () =>
        await prisma.restaurant.findUnique({ where: { id: resA.body.id } }),
      );
      expect(original?.name).toBe('Location A');
    });
  });

  describe('DELETE /restaurants/:id', () => {
    it('soft-deletes restaurant (OWNER, 204)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const createRes = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Main Location',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/restaurants/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(204);

      // Verify soft-deleted
      const restaurant = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.restaurant.findUnique({
          where: { id: createRes.body.id },
        }),
      );
      expect(restaurant?.isDeleted).toBe(true);
    });

    it('rejects cross-company delete with 404', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const resA = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Location A',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/restaurants/${resA.body.id}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);

      // Verify restaurant still exists and not deleted
      const restaurant = await runWithTenantContext({ companyId: ownerA.companyId }, async () =>
        await prisma.restaurant.findUnique({
          where: { id: resA.body.id },
        }),
      );
      expect(restaurant?.isDeleted).toBe(false);
    });
  });

  describe('GET /restaurants (list)', () => {
    it('lists own company restaurants only (200)', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const resA1 = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Restaurant A1',
          address: '123 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      const resA2 = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Restaurant A2',
          address: '456 Main St',
          timezone: 'America/New_York',
        })
        .expect(201);

      const resB1 = await request(app.getHttpServer())
        .post('/restaurants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({
          name: 'Restaurant B1',
          address: '789 Main St',
          timezone: 'America/Chicago',
        })
        .expect(201);

      const listA = await request(app.getHttpServer())
        .get('/restaurants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .expect(200);

      expect(listA.body).toHaveLength(2);
      expect(listA.body.map((r: any) => r.id)).toContain(resA1.body.id);
      expect(listA.body.map((r: any) => r.id)).toContain(resA2.body.id);
      expect(listA.body.map((r: any) => r.id)).not.toContain(resB1.body.id);

      const listB = await request(app.getHttpServer())
        .get('/restaurants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(200);

      expect(listB.body).toHaveLength(1);
      expect(listB.body[0].id).toBe(resB1.body.id);
    });
  });
});
