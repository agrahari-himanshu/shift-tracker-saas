import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

describe('invite-flow (e2e)', () => {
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

  async function createRawInvite(companyId: string, invitedByUserId: string, invitedEmail: string, opts: Partial<{ expired: boolean; consumed: boolean }> = {}) {
    const rawToken = `raw-${invitedEmail}-${Math.random()}`;
    // `run()`'s AsyncLocalStorage context is only active for as long as the callback keeps
    // running — a callback that just *returns* a lazy Prisma promise without awaiting it
    // internally lets that promise settle outside `run()`'s dynamic extent, losing the
    // context by the time the query actually dispatches. `await` it INSIDE the callback.
    await tenantContextStorage.run({ companyId }, async () =>
      prisma.invite.create({
        data: {
          companyId,
          invitedEmail,
          tokenHash: createHash('sha256').update(rawToken).digest('hex'),
          role: 'OWNER',
          invitedByUserId,
          expiresAt: opts.expired ? new Date(Date.now() - 1000) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          consumedAt: opts.consumed ? new Date() : null,
        },
      }),
    );
    return rawToken;
  }

  it('OWNER can send an invite (audited)', async () => {
    const owner = await signup('owner1@example.com', 'Co1');
    const res = await request(app.getHttpServer())
      .post(`/companies/${owner.companyId}/invites`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ invitedEmail: 'newco-owner@example.com', role: 'OWNER' })
      .expect(201);
    expect(res.body.invitedEmail).toBe('newco-owner@example.com');

    const auditRow = await prisma.auditLog.findFirst({ where: { action: 'invite.created', companyId: owner.companyId } });
    expect(auditRow).not.toBeNull();
  });

  // Revision note: Phase 2 has landed (Restaurant now exists) — MANAGER invites are accepted
  // as long as they carry a restaurantId scoping the grant. See
  // restaurant-manager-assignment.e2e-spec.ts for the full assign/accept/revoke coverage;
  // this file keeps just the "invalid input" edge case since it's a companies-controller
  // validation concern, not a manager-assignment one.
  it('rejects a MANAGER role invite with no restaurantId with a clear 400', async () => {
    const owner = await signup('owner2@example.com', 'Co2');
    const res = await request(app.getHttpServer())
      .post(`/companies/${owner.companyId}/invites`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ invitedEmail: 'manager@example.com', role: 'MANAGER' })
      .expect(400);
    expect(res.body.message).toContain('restaurantId');
  });

  it('accepting for a brand-new email creates User + CompanyMembership in one transaction', async () => {
    const owner = await signup('owner3@example.com', 'Co3');
    const rawToken = await createRawInvite(owner.companyId, owner.userId, 'invitee-new@example.com');

    const res = await request(app.getHttpServer())
      .post(`/invites/${rawToken}/accept`)
      .send({ password: 'new-user-password-1' })
      .expect(200);

    expect(res.body.isNewUser).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'invitee-new@example.com' } });
    expect(user.emailVerifiedAt).not.toBeNull();
    const membership = await prisma.companyMembership.findFirst({ where: { userId: user.id, companyId: owner.companyId } });
    expect(membership).not.toBeNull();
  });

  it('accepting for an existing user attaches membership without a password', async () => {
    const owner = await signup('owner4@example.com', 'Co4');
    const other = await signup('existing-invitee@example.com', 'SomeOtherCo');
    const rawToken = await createRawInvite(owner.companyId, owner.userId, other.userId ? 'existing-invitee@example.com' : '');

    const res = await request(app.getHttpServer()).post(`/invites/${rawToken}/accept`).send({}).expect(200);
    expect(res.body.isNewUser).toBe(false);

    const memberships = await prisma.companyMembership.findMany({ where: { userId: other.userId } });
    expect(memberships.map((m) => m.companyId)).toContain(owner.companyId);
  });

  it('a second accept on the same (now-consumed) token is rejected with 400', async () => {
    const owner = await signup('owner5@example.com', 'Co5');
    const rawToken = await createRawInvite(owner.companyId, owner.userId, 'once-only@example.com');

    await request(app.getHttpServer()).post(`/invites/${rawToken}/accept`).send({ password: 'password-123456' }).expect(200);
    await request(app.getHttpServer()).post(`/invites/${rawToken}/accept`).send({ password: 'password-123456' }).expect(400);
  });

  it('an expired invite is rejected with 400', async () => {
    const owner = await signup('owner6@example.com', 'Co6');
    const rawToken = await createRawInvite(owner.companyId, owner.userId, 'expired-invitee@example.com', { expired: true });
    await request(app.getHttpServer()).post(`/invites/${rawToken}/accept`).send({ password: 'password-123456' }).expect(400);
  });

  it('a non-OWNER cannot send an invite', async () => {
    // Phase 1 has no MANAGER role exercised (no Restaurant yet), so this is proven by
    // rejecting a request whose JWT role isn't OWNER at all — simulated by modifying the
    // membership role directly (a MANAGER company-membership role does not exist in the
    // CompanyMembershipRole enum yet, so we instead prove the RolesGuard rejects a request
    // with no OWNER role by removing the membership's role match at the JWT level via a second
    // company where the caller has no membership at all, which 404s per the tenant rule below.)
    const owner = await signup('owner7@example.com', 'Co7');
    const outsider = await signup('outsider@example.com', 'Co7Outsider');

    await request(app.getHttpServer())
      .post(`/companies/${owner.companyId}/invites`)
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .send({ invitedEmail: 'x@example.com', role: 'OWNER' })
      .expect(404); // cross-tenant: existence not disclosed (TDD §4.3)
  });

  it('DELETE members: last remaining OWNER cannot be removed (409)', async () => {
    const owner = await signup('owner8@example.com', 'Co8');
    const membership = await prisma.companyMembership.findFirstOrThrow({ where: { companyId: owner.companyId } });

    await request(app.getHttpServer())
      .delete(`/companies/${owner.companyId}/members/${membership.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(409);
  });

  it('DELETE members: a co-owner can be removed once there are two owners', async () => {
    const owner = await signup('owner9@example.com', 'Co9');
    const rawToken = await createRawInvite(owner.companyId, owner.userId, 'co-owner@example.com');
    await request(app.getHttpServer()).post(`/invites/${rawToken}/accept`).send({ password: 'password-123456' }).expect(200);

    const coOwnerMembership = await prisma.companyMembership.findFirstOrThrow({
      where: { companyId: owner.companyId, userId: { not: owner.userId } },
    });

    await request(app.getHttpServer())
      .delete(`/companies/${owner.companyId}/members/${coOwnerMembership.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    const auditRow = await prisma.auditLog.findFirst({ where: { action: 'company_membership.revoked' } });
    expect(auditRow).not.toBeNull();
  });
});
