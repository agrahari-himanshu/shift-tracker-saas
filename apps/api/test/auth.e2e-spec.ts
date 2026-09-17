import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { runWithTenantContext } from '../src/common/tenant/tenant-context';
import { createHash } from 'node:crypto';

describe('auth (e2e)', () => {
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

  const signupBody = { email: 'owner@example.com', password: 'correct-password-1', companyName: 'Acme Co' };

  describe('POST /auth/signup', () => {
    it('creates User + Company + CompanyMembership(OWNER) and never returns passwordHash', async () => {
      const res = await request(app.getHttpServer()).post('/auth/signup').send(signupBody).expect(201);

      expect(res.body.accessToken).toBeDefined();
      expect(res.body.passwordHash).toBeUndefined();
      // AuthTokensResponseDto default-denies everything but the fields it explicitly @Expose()s.
      // `user` (via UserResponseDto) is an intentional, adopted part of the contract — frontend
      // AuthContext hydration in web-admin/web-platform reads response.user directly — so assert
      // its shape rather than its absence: safe fields present, passwordHash never leaked.
      expect(res.body.user).toBeDefined();
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user).toEqual({
        id: expect.any(String),
        email: signupBody.email,
        createdAt: expect.any(String),
        emailVerifiedAt: null,
        isPlatformAdmin: false,
      });

      const user = await prisma.user.findUnique({ where: { email: signupBody.email } });
      expect(user).not.toBeNull();
      const membership = await prisma.companyMembership.findFirst({ where: { userId: user!.id } });
      expect(membership?.role).toBe('OWNER');

      // Membership context for navbar/AuthContext hydration (frontend TDD §9): companyName
      // alongside id/companyId/role, and an empty restaurantAssignments (no RestaurantManager
      // rows exist yet for a brand-new company).
      expect(res.body.memberships).toEqual([
        { id: expect.any(String), companyId: expect.any(String), companyName: signupBody.companyName, role: 'OWNER' },
      ]);
      expect(res.body.restaurantAssignments).toEqual([]);

      const setCookie = res.headers['set-cookie'];
      expect(setCookie).toBeDefined();
    });

    it('rejects a duplicate email with 409', async () => {
      await request(app.getHttpServer()).post('/auth/signup').send(signupBody).expect(201);
      await request(app.getHttpServer()).post('/auth/signup').send(signupBody).expect(409);
    });

    it('rejects a client-supplied companyId in the body (forbidNonWhitelisted)', async () => {
      await request(app.getHttpServer())
        .post('/auth/signup')
        .send({ ...signupBody, companyId: 'sneaky-id' })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await request(app.getHttpServer()).post('/auth/signup').send(signupBody);
    });

    it('logs in with correct credentials', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: signupBody.email, password: signupBody.password })
        .expect(201)
        .expect((res) => {
          expect(res.body.accessToken).toBeDefined();
          expect(res.body.memberships).toEqual([
            { id: expect.any(String), companyId: expect.any(String), companyName: signupBody.companyName, role: 'OWNER' },
          ]);
          expect(res.body.restaurantAssignments).toEqual([]);
        });
    });

    it('returns populated restaurantAssignments and empty memberships for a Restaurant-Manager-only user (no CompanyMembership row)', async () => {
      const company = await prisma.company.findFirst({ where: { name: signupBody.companyName } });
      // Restaurant/RestaurantManager are TENANT_SCOPED_MODELS (TDD §4.1) — direct test-setup
      // writes need an explicit companyId in AsyncLocalStorage context, same as every other
      // e2e spec's setup for these models (e.g. restaurant-crud.e2e-spec.ts), since there is no
      // HTTP request here to have a TenantGuard-populated context.
      const restaurant = await runWithTenantContext({ companyId: company!.id }, async () =>
        await prisma.restaurant.create({
          data: { companyId: company!.id, name: 'Downtown Location', address: '123 Main St', timezone: 'America/New_York' },
        }),
      );
      const managerUser = await prisma.user.create({
        data: { email: 'manager@example.com', passwordHash: (await prisma.user.findUnique({ where: { email: signupBody.email } }))!.passwordHash },
      });
      await runWithTenantContext({ companyId: company!.id }, async () =>
        await prisma.restaurantManager.create({
          data: { userId: managerUser.id, restaurantId: restaurant.id, companyId: company!.id },
        }),
      );

      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: managerUser.email, password: signupBody.password })
        .expect(201);

      expect(res.body.memberships).toEqual([]);
      expect(res.body.restaurantAssignments).toEqual([
        { restaurantId: restaurant.id, restaurantName: restaurant.name, companyId: company!.id },
      ]);
    });

    it('rejects wrong password with a generic 401 message', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: signupBody.email, password: 'wrong-password' })
        .expect(401);
      expect(res.body.message.toLowerCase()).not.toContain('user not found');
    });

    it('rejects login for an unknown email with the same generic message (no enumeration)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'nobody@example.com', password: 'whatever12345' })
        .expect(401);
      expect(res.body.message.toLowerCase()).not.toContain('user not found');
    });

    it("403's a suspended company's owner", async () => {
      const company = await prisma.company.findFirst({ where: { name: signupBody.companyName } });
      await prisma.company.update({ where: { id: company!.id }, data: { status: 'SUSPENDED' } });

      // Login itself is not gated on suspension...
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: signupBody.email, password: signupBody.password })
        .expect(201);

      // ...but every subsequent tenant-scoped request is (TenantGuard, TDD §4.1).
      await request(app.getHttpServer())
        .get(`/companies/${company!.id}`)
        .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
        .expect(403);
    });
  });

  describe('POST /auth/refresh', () => {
    it('rotates the refresh token and rejects reuse of the old one (whole family revoked)', async () => {
      const signupRes = await request(app.getHttpServer()).post('/auth/signup').send(signupBody);
      const originalCookie = signupRes.headers['set-cookie'][0];

      const refreshRes = await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', originalCookie)
        .expect(201);
      expect(refreshRes.body.accessToken).toBeDefined();
      expect(refreshRes.body.memberships).toEqual([
        { id: expect.any(String), companyId: expect.any(String), companyName: signupBody.companyName, role: 'OWNER' },
      ]);
      expect(refreshRes.body.restaurantAssignments).toEqual([]);
      const rotatedCookie = refreshRes.headers['set-cookie'][0];
      expect(rotatedCookie).not.toBe(originalCookie);

      // Reusing the original (now-revoked) refresh token must fail...
      await request(app.getHttpServer()).post('/auth/refresh').set('Cookie', originalCookie).expect(401);

      // ...and revoke the entire family: the just-rotated token is now invalid too.
      await request(app.getHttpServer()).post('/auth/refresh').set('Cookie', rotatedCookie).expect(401);
    });

    it('rejects a request with no refresh cookie', async () => {
      await request(app.getHttpServer()).post('/auth/refresh').expect(401);
    });
  });

  describe('POST /auth/verify-email', () => {
    it('verifies with a valid token and no-ops on re-verification', async () => {
      await request(app.getHttpServer()).post('/auth/signup').send(signupBody);
      const user = await prisma.user.findUniqueOrThrow({ where: { email: signupBody.email } });
      const tokenRow = await prisma.emailVerificationToken.findFirstOrThrow({ where: { userId: user.id } });

      // We only have the hash in the DB; simulate having the raw token by minting one with
      // the same hash relationship isn't possible from here, so we test via the service's
      // own hash function through a raw insert with a known raw value instead.
      const rawToken = 'known-raw-verification-token';
      await prisma.emailVerificationToken.update({
        where: { id: tokenRow.id },
        data: { tokenHash: createHash('sha256').update(rawToken).digest('hex') },
      });

      await request(app.getHttpServer()).post('/auth/verify-email').send({ token: rawToken }).expect(200);

      const verified = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(verified.emailVerifiedAt).not.toBeNull();

      // Re-verifying (same or another token) for an already-verified user is a no-op, not an error.
      await request(app.getHttpServer()).post('/auth/verify-email').send({ token: rawToken }).expect(200);
    });

    it('rejects an expired token with 400', async () => {
      await request(app.getHttpServer()).post('/auth/signup').send(signupBody);
      const user = await prisma.user.findUniqueOrThrow({ where: { email: signupBody.email } });
      const rawToken = 'expired-token';
      await prisma.emailVerificationToken.updateMany({
        where: { userId: user.id },
        data: {
          tokenHash: createHash('sha256').update(rawToken).digest('hex'),
          expiresAt: new Date(Date.now() - 1000),
        },
      });
      await request(app.getHttpServer()).post('/auth/verify-email').send({ token: rawToken }).expect(400);
    });
  });

  describe('POST /auth/forgot-password + /auth/reset-password', () => {
    it('always returns 200 for forgot-password regardless of whether the email exists', async () => {
      await request(app.getHttpServer()).post('/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
    });

    it('resets the password and revokes existing sessions', async () => {
      const signupRes = await request(app.getHttpServer()).post('/auth/signup').send(signupBody);
      const refreshCookie = signupRes.headers['set-cookie'][0];

      await request(app.getHttpServer()).post('/auth/forgot-password').send({ email: signupBody.email }).expect(200);

      const user = await prisma.user.findUniqueOrThrow({ where: { email: signupBody.email } });
      const resetTokenRow = await prisma.passwordResetToken.findFirstOrThrow({ where: { userId: user.id } });
      const rawToken = 'known-raw-reset-token';
      await prisma.passwordResetToken.update({
        where: { id: resetTokenRow.id },
        data: { tokenHash: createHash('sha256').update(rawToken).digest('hex') },
      });

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: rawToken, newPassword: 'brand-new-password-1' })
        .expect(200);

      // Old refresh token was revoked by the reset.
      await request(app.getHttpServer()).post('/auth/refresh').set('Cookie', refreshCookie).expect(401);

      // New password works; old one doesn't.
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: signupBody.email, password: 'brand-new-password-1' })
        .expect(201);
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: signupBody.email, password: signupBody.password })
        .expect(401);
    });
  });

  describe('POST /auth/resend-verification', () => {
    it('resends email for unverified user', async () => {
      await request(app.getHttpServer()).post('/auth/signup').send(signupBody);

      const res = await request(app.getHttpServer())
        .post('/auth/resend-verification')
        .send({ email: signupBody.email })
        .expect(200);

      expect(res.body.status).toBe('ok');

      // Verify a new token was created
      const user = await prisma.user.findUniqueOrThrow({ where: { email: signupBody.email } });
      const tokens = await prisma.emailVerificationToken.findMany({ where: { userId: user.id } });
      expect(tokens.length).toBeGreaterThanOrEqual(2); // Original from signup + new one
    });

    it('returns 200 for non-existent email (no enumeration)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/resend-verification')
        .send({ email: 'nobody@example.com' })
        .expect(200);

      expect(res.body.status).toBe('ok');
    });

    it('returns 429 when rate limit exceeded (5 attempts per hour)', async () => {
      // Make 5 successful requests
      for (let i = 0; i < 5; i++) {
        await request(app.getHttpServer())
          .post('/auth/resend-verification')
          .send({ email: signupBody.email })
          .expect(200);
      }

      // 6th request should be rate-limited
      await request(app.getHttpServer())
        .post('/auth/resend-verification')
        .send({ email: signupBody.email })
        .expect(429);
    });

    it('rejects missing email field with 400', async () => {
      await request(app.getHttpServer()).post('/auth/resend-verification').send({}).expect(400);
    });

    it('rejects invalid email with 400', async () => {
      await request(app.getHttpServer())
        .post('/auth/resend-verification')
        .send({ email: 'not-an-email' })
        .expect(400);
    });
  });
});
