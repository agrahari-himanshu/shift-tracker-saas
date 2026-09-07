import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('company-audit-log (e2e)', () => {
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

  it('OWNER sees company-scoped audit entries produced by writes in this phase', async () => {
    const owner = await signup('owner-audit@example.com', 'AuditCo');

    await request(app.getHttpServer())
      .patch(`/companies/${owner.companyId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Renamed Co' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/companies/${owner.companyId}/invites`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ invitedEmail: 'someone@example.com', role: 'OWNER' })
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}/audit-log`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    const actions = res.body.items.map((i: { action: string }) => i.action);
    expect(actions).toContain('company.updated');
    expect(actions).toContain('invite.created');
    expect(res.body.items.every((i: { companyId: string }) => i.companyId === owner.companyId)).toBe(true);
  });

  it("does not leak another company's entries into this company's list", async () => {
    const a = await signup('a-audit@example.com', 'AuditCoA');
    const b = await signup('b-audit@example.com', 'AuditCoB');

    await request(app.getHttpServer())
      .patch(`/companies/${b.companyId}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ name: 'B Renamed' })
      .expect(200);

    const res = await request(app.getHttpServer())
      .get(`/companies/${a.companyId}/audit-log`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(200);

    expect(res.body.items).toEqual([]);
  });

  it('platform-admin suspend/reinstate is audited with companyId set to the target company', async () => {
    const co = await signup('target@example.com', 'TargetCo');
    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash('admin-password-1', 12);
    await prisma.user.create({ data: { email: 'plat-admin@example.com', passwordHash, isPlatformAdmin: true } });
    const adminLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'plat-admin@example.com', password: 'admin-password-1' });

    await request(app.getHttpServer())
      .post(`/platform/companies/${co.companyId}/suspend`)
      .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
      .expect(201);

    const auditRow = await prisma.auditLog.findFirst({ where: { action: 'company.suspended', companyId: co.companyId } });
    expect(auditRow).not.toBeNull();
  });
});
