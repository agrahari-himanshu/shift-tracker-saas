import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as bcrypt from 'bcrypt';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';

/**
 * `GET /platform/audit-log` — the one sanctioned cross-tenant `AuditLog` reader
 * (platform-admin's own explicit exception, TDD §4.1/§13.3). Covers: cross-tenant visibility
 * (an OWNER's own `GET /companies/:id/audit-log` cannot see this), `companyId`/`entityType`
 * filtering, and the `PlatformAdminGuard` (`isPlatformAdmin`-only) gate.
 */
describe('platform-audit-log (e2e)', () => {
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

  async function loginPlatformAdmin() {
    const passwordHash = await bcrypt.hash('admin-password-1', 12);
    await prisma.user.create({ data: { email: 'plat-admin-audit@example.com', passwordHash, isPlatformAdmin: true } });
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'plat-admin-audit@example.com', password: 'admin-password-1' });
    return res.body.accessToken as string;
  }

  it('returns audit rows across every tenant, unlike the per-company reader', async () => {
    const a = await signup('a-platform-audit@example.com', 'PlatCoA');
    const b = await signup('b-platform-audit@example.com', 'PlatCoB');

    await request(app.getHttpServer())
      .patch(`/companies/${a.companyId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'A Renamed' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/companies/${b.companyId}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ name: 'B Renamed' })
      .expect(200);

    const adminToken = await loginPlatformAdmin();
    const res = await request(app.getHttpServer())
      .get('/platform/audit-log')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const companyIds = res.body.items.map((i: { companyId: string }) => i.companyId);
    expect(companyIds).toContain(a.companyId);
    expect(companyIds).toContain(b.companyId);
  });

  it('filters by companyId query param', async () => {
    const a = await signup('a-platform-audit-filter@example.com', 'PlatCoAFilter');
    const b = await signup('b-platform-audit-filter@example.com', 'PlatCoBFilter');

    await request(app.getHttpServer())
      .patch(`/companies/${a.companyId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'A Renamed 2' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/companies/${b.companyId}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ name: 'B Renamed 2' })
      .expect(200);

    const adminToken = await loginPlatformAdmin();
    const res = await request(app.getHttpServer())
      .get('/platform/audit-log')
      .query({ companyId: a.companyId })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items.every((i: { companyId: string }) => i.companyId === a.companyId)).toBe(true);
  });

  it('filters by entityType query param', async () => {
    const a = await signup('a-platform-audit-entity@example.com', 'PlatCoAEntity');

    await request(app.getHttpServer())
      .patch(`/companies/${a.companyId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'A Renamed 3' })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/companies/${a.companyId}/invites`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ invitedEmail: 'someone-entity@example.com', role: 'OWNER' })
      .expect(201);

    const adminToken = await loginPlatformAdmin();
    const res = await request(app.getHttpServer())
      .get('/platform/audit-log')
      .query({ companyId: a.companyId, entityType: 'Invite' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items.every((i: { entityType: string }) => i.entityType === 'Invite')).toBe(true);
  });

  it('rejects a non-platform-admin caller with 403', async () => {
    const owner = await signup('non-admin-platform-audit@example.com', 'NonAdminCo');

    await request(app.getHttpServer())
      .get('/platform/audit-log')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(403);
  });
});
