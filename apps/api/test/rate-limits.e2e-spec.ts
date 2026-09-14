import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * Group 6 QA test-coverage backfill, item 5 — the two named TDD §12 rate limits that this repo
 * had no dedicated e2e coverage for yet (login's `throttle:login:<email>` already has one in
 * `auth.e2e-spec.ts`, which this file follows the exact "N successes then a 429, next request
 * unaffected for a different scope key" pattern of):
 *
 *  - `throttle:invite:<companyId>` — 20/hour per company (`apps/api/src/companies/companies.
 *    controller.ts`'s `createInvite`: `this.rateLimiter.assertWithinLimit('invite', id, 20,
 *    60 * 60)`).
 *  - `throttle:password-reset:<email>` — 5/hour per email (`apps/api/src/auth/auth.
 *    controller.ts`'s `forgotPassword`: `this.rateLimiter.assertWithinLimit('password-reset',
 *    body.email, 5, 60 * 60)`).
 *
 * Redis-backed counters — `resetTestDb`'s `redis.flushdb()` (see `test/utils/test-app.ts`)
 * clears them between tests, so no cross-test bleed to worry about.
 */
describe('rate-limits (e2e)', () => {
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

  describe('throttle:invite:<companyId> (TDD §12, companies.controller.ts:76)', () => {
    it('allows 20 invites/hour for a company, 429s the 21st, and leaves a different company unaffected', async () => {
      const owner = await signup('owner-a@example.com', 'Company A');
      const otherOwner = await signup('owner-b@example.com', 'Company B');

      for (let i = 0; i < 20; i++) {
        await request(app.getHttpServer())
          .post(`/companies/${owner.companyId}/invites`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({ invitedEmail: `invitee-${i}@example.com`, role: 'OWNER' })
          .expect(201);
      }

      // 21st invite for the same company, same hour window, is rate-limited.
      await request(app.getHttpServer())
        .post(`/companies/${owner.companyId}/invites`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ invitedEmail: 'invitee-21@example.com', role: 'OWNER' })
        .expect(429);

      // A second company's own `throttle:invite:<companyId>` bucket is untouched — its first
      // invite still succeeds even though Company A's is now exhausted.
      await request(app.getHttpServer())
        .post(`/companies/${otherOwner.companyId}/invites`)
        .set('Authorization', `Bearer ${otherOwner.accessToken}`)
        .send({ invitedEmail: 'invitee-other-co@example.com', role: 'OWNER' })
        .expect(201);

      const inviteCountCompanyA = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.invite.count({ where: { companyId: owner.companyId } }),
      );
      expect(inviteCountCompanyA).toBe(20);
    });
  });

  describe('throttle:password-reset:<email> (TDD §12, auth.controller.ts:104)', () => {
    it('allows 5 forgot-password requests/hour for an email, 429s the 6th, and leaves a different email unaffected', async () => {
      const email = 'reset-target@example.com';
      await signup(email, 'Company A');

      for (let i = 0; i < 5; i++) {
        await request(app.getHttpServer()).post('/auth/forgot-password').send({ email }).expect(200);
      }

      // 6th request for the same email, same hour window, is rate-limited.
      await request(app.getHttpServer()).post('/auth/forgot-password').send({ email }).expect(429);

      // A different email's own `throttle:password-reset:<email>` bucket is untouched — TDD
      // §6/§12: this endpoint always 200s regardless of whether the email exists, so this also
      // confirms the *limiter* itself is scoped per email, not global/IP-wide.
      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'someone-else@example.com' })
        .expect(200);
    });
  });
});
