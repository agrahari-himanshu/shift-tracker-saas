import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('GET /companies/:id/members (e2e)', () => {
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
    return { accessToken: res.body.accessToken as string, companyId: decoded.companyId as string, userId: decoded.sub as string };
  }

  it('lists members with pagination for OWNER', async () => {
    const owner = await signup('owner@example.com', 'Test Company');

    const res = await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    expect(res.body.items).toBeDefined();
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.total).toBeDefined();
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(20);

    // Verify the owner is in the list
    expect(res.body.items.length).toBeGreaterThan(0);
    const ownerMember = res.body.items.find((m: any) => m.userId === owner.userId);
    expect(ownerMember).toBeDefined();
    expect(ownerMember?.role).toBe('OWNER');
    expect(ownerMember?.email).toBe('owner@example.com');
  });

  it('includes email field in member response', async () => {
    const owner = await signup('owner@example.com', 'Test Company');

    const res = await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    expect(res.body.items.length).toBeGreaterThan(0);
    const member = res.body.items[0];
    expect(member.email).toBeDefined();
    expect(member.id).toBeDefined();
    expect(member.userId).toBeDefined();
    expect(member.companyId).toBe(owner.companyId);
    expect(member.role).toBeDefined();
    expect(member.createdAt).toBeDefined();
  });

  it('respects pagination parameters', async () => {
    const owner = await signup('owner@example.com', 'Test Company');

    // Manually create additional members via direct CompanyMembership inserts to avoid invite complexity
    const user1 = await prisma.user.create({ data: { email: 'member1@example.com', passwordHash: 'hash' } });
    const user2 = await prisma.user.create({ data: { email: 'member2@example.com', passwordHash: 'hash' } });
    const user3 = await prisma.user.create({ data: { email: 'member3@example.com', passwordHash: 'hash' } });

    // Directly insert memberships (not using the service as that requires proper context)
    for (const userId of [user1.id, user2.id, user3.id]) {
      await prisma.companyMembership.create({
        data: { userId, companyId: owner.companyId, role: 'OWNER' },
      });
    }

    // Test page 1 with pageSize 2
    const res1 = await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}/members?page=1&pageSize=2`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    expect(res1.body.items.length).toBe(2);
    expect(res1.body.page).toBe(1);
    expect(res1.body.pageSize).toBe(2);
    expect(res1.body.total).toBe(4); // owner + 3 added

    // Test page 2
    const res2 = await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}/members?page=2&pageSize=2`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    expect(res2.body.items.length).toBe(2);
    expect(res2.body.page).toBe(2);
  });

  it('returns 403 for non-OWNER user (once MANAGER is supported)', async () => {
    // TODO: Once Phase 2 ships with RestaurantManager, add a MANAGER user and verify they get 403.
    // For now, we can only test with OWNER users.
    const owner = await signup('owner@example.com', 'Test Company');

    // OWNER should succeed
    await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
  });

  it('returns 404 for cross-tenant access (not 403)', async () => {
    const owner1 = await signup('owner1@example.com', 'Company 1');
    const owner2 = await signup('owner2@example.com', 'Company 2');

    // owner2 tries to access Company 1's members
    await request(app.getHttpServer())
      .get(`/companies/${owner1.companyId}/members`)
      .set('Authorization', `Bearer ${owner2.accessToken}`)
      .expect(404);
  });

  it('returns 401 without authentication', async () => {
    const owner = await signup('owner@example.com', 'Test Company');

    await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}/members`)
      .expect(401);
  });
});
