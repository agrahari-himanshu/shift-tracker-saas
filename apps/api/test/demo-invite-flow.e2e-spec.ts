import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { createHash } from 'crypto';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

describe('DEMO: invite-accept flow (RLS bootstrap-lookup fix)', () => {
  let app: INestApplication, prisma: PrismaService;
  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => { await resetTestDb(app); });
  afterAll(async () => { await app.close(); });

  it('a pre-auth invite token can be looked up and accepted under real RLS enforcement', async () => {
    const signup = await request(app.getHttpServer()).post('/auth/signup').send({
      email: 'owner@demo.com', companyName: 'Demo Co', password: 'password-123456',
    });
    console.log(`\n1. OWNER signs up -> ${signup.status}`);
    const companyId = signup.body.memberships[0].companyId;
    const ownerId = signup.body.user.id;

    const rawToken = `demo-token-${Math.random()}`;
    await tenantContextStorage.run({ companyId }, async () =>
      prisma.invite.create({
        data: {
          companyId, invitedEmail: 'manager@demo.com',
          tokenHash: createHash('sha256').update(rawToken).digest('hex'),
          role: 'MANAGER', invitedByUserId: ownerId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    );
    console.log('2. OWNER invites manager@demo.com (Invite row created, no tenant context active for the accept call)');

    // This is the exact call that was returning 400 INVITE_EXPIRED_OR_CONSUMED before today's fix,
    // because the pre-auth bootstrap lookup could never see its own row under RLS.
    const accept = await request(app.getHttpServer())
      .post(`/invites/${rawToken}/accept`)
      .send({ password: 'manager-password-1' });
    console.log(`3. Invitee accepts (pre-auth, no companyId known yet) -> ${accept.status} ${JSON.stringify(accept.body)}`);

    expect(accept.status).toBe(200);
    expect(accept.body.companyId).toBe(companyId);

    const membership = await tenantContextStorage.run({ companyId }, async () =>
      prisma.companyMembership.findFirst({ where: { companyId, role: 'MANAGER' } }),
    );
    console.log(`4. CompanyMembership(MANAGER) now exists for the new user -> ${JSON.stringify(membership)}`);
    expect(membership).toBeTruthy();

    const secondAccept = await request(app.getHttpServer())
      .post(`/invites/${rawToken}/accept`)
      .send({ password: 'manager-password-1' });
    console.log(`5. Re-using the same (now-consumed) token is rejected -> ${secondAccept.status} ${JSON.stringify(secondAccept.body)}`);
    expect(secondAccept.status).toBe(400);
  });
});
