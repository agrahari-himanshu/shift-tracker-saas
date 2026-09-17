import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { StripeAdapter } from '@shift-tracker/payment-providers';
import { Prisma } from '@prisma/client';
import { BillingEventHandler } from '../src/billing/billing-event.handler';
import { runWithTenantContext } from '../src/common/tenant/tenant-context';

/**
 * BILLING_FDD §7/§8/§9/§10 — Group 6 backend test-coverage backfill, covering four gaps this
 * suite's siblings (`billing-webhooks.e2e-spec.ts`, `billing.service.spec.ts`,
 * `billing-plan-context.resolver.spec.ts`) don't:
 *
 *  1. A real TRIALING -> ACTIVE -> CANCELED `Subscription.status` transition driven through
 *     `BillingEventHandler.processEvent` (called directly, same "exposed for deterministic
 *     testing" pattern as `AbandonedShiftHandler`'s scan methods) against real Postgres, with
 *     `AuditLog` rows asserted at each step.
 *  2. `POST /billing/cancel`'s request-time audit row (`billing.cancellation_requested`, real
 *     `actorUserId`, `entityId` resolved from the response).
 *  3. `GET /billing/invoices` never leaking internal-only Prisma fields.
 *  4. Both branches of the platform-admin payment-provider-switch 409 guard.
 *
 * Real dockerized Postgres + Redis throughout (`createTestApp`/`resetTestDb`, FDD §11) —
 * `StripeAdapter` is overridden only where a call would otherwise require live Stripe
 * credentials/network access (`cancelSubscription`), never to mock the DB-write/audit path
 * itself.
 *
 * Every direct `prisma.subscription`/`prisma.invoice` call below runs inside
 * `runWithTenantContext(ctx, async () => { ... await ...; })` with an `async` callback body and
 * an explicit `await` on the query — never a plain arrow synchronously returning the Prisma
 * promise. This is the same documented ALS gotcha already called out in
 * `company-suspension.e2e-spec.ts`'s `enableDeviceAuth` helper and `bootstrap-lookup.ts`: Prisma
 * defers actual query dispatch to `.then()`, so a plain `() => prisma.x.y(...)` arrow lets
 * `AsyncLocalStorage.run(...)` return (and the store go out of scope) before the query actually
 * fires, causing `tenantScopingMiddleware` to see no `companyId` at all.
 */
describe('billing (e2e) — BILLING_FDD §7/§8/§9/§10', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let stripeAdapterStub: { cancelSubscription: jest.Mock };

  beforeAll(async () => {
    stripeAdapterStub = { cancelSubscription: jest.fn().mockResolvedValue(undefined) };
    app = await createTestApp((builder) => builder.overrideProvider(StripeAdapter).useValue(stripeAdapterStub));
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
    jest.clearAllMocks();
    stripeAdapterStub.cancelSubscription.mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await app.close();
  });

  async function signupOwner(email: string, companyName: string) {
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

  async function loginAsPlatformAdmin(email: string): Promise<string> {
    const passwordHash = await bcrypt.hash('admin-password-1', 12);
    await prisma.user.create({ data: { email, passwordHash, isPlatformAdmin: true } });
    const res = await request(app.getHttpServer()).post('/auth/login').send({ email, password: 'admin-password-1' });
    return res.body.accessToken as string;
  }

  /**
   * `AuthService.signup` now `await`s `eventEmitter.emitAsync('company.created', ...)` before
   * returning its HTTP response, so `CompanyCreatedListener`'s `Subscription.create` is always
   * committed by the time `signupOwner` above resolves — this helper no longer races anything.
   * It stays a plain lookup (rather than being removed) purely because most call sites below
   * just want "the signup-created Subscription row," and a single retry pass costs nothing if
   * some future change reintroduces async listener timing. See the dedicated regression test
   * `'GET /billing/subscription immediately after signup does not 404 (company.created race)'`
   * below for the actual no-race assertion.
   */
  async function waitForSignupSubscription(companyId: string) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const found = await runWithTenantContext({ companyId }, async () => {
        return await prisma.subscription.findFirst({ where: { companyId } });
      });
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error(`No Subscription row appeared for companyId=${companyId} after polling.`);
  }

  /** Gives the signup-created Subscription row a real providerSubscriptionId/providerCustomerId
   * so `BillingService.cancelSubscription`/webhook bootstrap-lookup treat it as "live" — the
   * signup listener (`company-created.listener.ts`) intentionally leaves both null. */
  async function makeSubscriptionLive(companyId: string, overrides: Record<string, unknown> = {}) {
    const subscription = await waitForSignupSubscription(companyId);
    return runWithTenantContext({ companyId }, async () => {
      return await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          providerSubscriptionId: 'sub_e2e_1',
          providerCustomerId: 'cus_e2e_1',
          status: 'TRIALING',
          trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          ...overrides,
        },
      });
    });
  }

  async function findSubscription(companyId: string) {
    return runWithTenantContext({ companyId }, async () => {
      return await prisma.subscription.findFirstOrThrow({ where: { companyId } });
    });
  }

  async function insertAndProcessBillingEvent(
    handler: BillingEventHandler,
    providerEventId: string,
    payloadRaw: Record<string, unknown>,
  ) {
    const billingEvent = await prisma.billingEvent.create({
      data: {
        provider: 'STRIPE',
        providerEventId,
        type: providerEventId,
        payloadRaw: payloadRaw as Prisma.InputJsonValue,
      },
    });
    await handler.processEvent(billingEvent.id);
    return billingEvent.id;
  }

  describe('signup / company.created race (BILLING_FDD §7, TDD §7.4)', () => {
    it('GET /billing/subscription immediately after signup does not 404 (company.created race)', async () => {
      // Regression test for the race where `AuthService.signup` used a fire-and-forget
      // `eventEmitter.emit('company.created', ...)` — the HTTP signup response could return
      // before `CompanyCreatedListener`'s `Subscription.create` committed, so a client hitting
      // this endpoint right after signup could see a spurious 404. `signup` now `await`s
      // `emitAsync(...)`, so the very next request in the same test (no polling, no sleep)
      // must already see the Subscription row.
      const owner = await signupOwner('owner-signup-race@example.com', 'Signup Race Co');

      const res = await request(app.getHttpServer())
        .get('/billing/subscription')
        .set('Authorization', `Bearer ${owner.accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.planKey).toBe('FREE');
      expect(res.body.status).toBe('ACTIVE');
    });
  });

  describe('subscription state transitions (BILLING_FDD §7/§8)', () => {
    it('TRIALING -> ACTIVE -> CANCELED via real webhook events, with an AuditLog row recorded at each transition', async () => {
      const owner = await signupOwner('owner-transitions@example.com', 'Transitions Co');
      await makeSubscriptionLive(owner.companyId);
      const handler = app.get(BillingEventHandler);

      // Sanity: starts TRIALING.
      let subscription = await findSubscription(owner.companyId);
      expect(subscription.status).toBe('TRIALING');

      // TRIALING -> ACTIVE (SUBSCRIPTION_UPDATED, status=active)
      await insertAndProcessBillingEvent(handler, 'evt_transition_1', {
        type: 'SUBSCRIPTION_UPDATED',
        providerEventId: 'evt_transition_1',
        providerSubscriptionId: 'sub_e2e_1',
        status: 'active',
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        cancelAtPeriodEnd: false,
      });
      subscription = await findSubscription(owner.companyId);
      expect(subscription.status).toBe('ACTIVE');

      // ACTIVE -> CANCELED (SUBSCRIPTION_CANCELED)
      await insertAndProcessBillingEvent(handler, 'evt_transition_2', {
        type: 'SUBSCRIPTION_CANCELED',
        providerEventId: 'evt_transition_2',
        providerSubscriptionId: 'sub_e2e_1',
      });
      subscription = await findSubscription(owner.companyId);
      expect(subscription.status).toBe('CANCELED');

      const auditRows = await prisma.auditLog.findMany({
        where: { companyId: owner.companyId, action: 'billing.subscription_status_changed' },
        orderBy: { createdAt: 'asc' },
      });
      expect(auditRows).toHaveLength(2);
      expect(auditRows[0].metadata).toMatchObject({ before: 'TRIALING', after: 'ACTIVE' });
      expect(auditRows[1].metadata).toMatchObject({ before: 'ACTIVE', after: 'CANCELED' });
    });
  });

  describe('POST /billing/cancel audit trail (BILLING_FDD §8 2026-09-14 revision note)', () => {
    it('writes an AuditLog row with action billing.cancellation_requested, entityType Subscription, the response id, and a real actorUserId', async () => {
      const owner = await signupOwner('owner-cancel-audit@example.com', 'Cancel Audit Co');
      await makeSubscriptionLive(owner.companyId, { status: 'ACTIVE', trialEndsAt: null });

      const res = await request(app.getHttpServer())
        .post('/billing/cancel')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ atPeriodEnd: true })
        .expect(201);

      const subscriptionId = res.body.id as string;
      expect(subscriptionId).toBeTruthy();
      expect(stripeAdapterStub.cancelSubscription).toHaveBeenCalledWith('sub_e2e_1', true);

      const auditRows = await prisma.auditLog.findMany({
        where: { companyId: owner.companyId, action: 'billing.cancellation_requested' },
      });
      expect(auditRows).toHaveLength(1);
      expect(auditRows[0].entityType).toBe('Subscription');
      expect(auditRows[0].entityId).toBe(subscriptionId);
      expect(auditRows[0].actorUserId).toBe(owner.userId);
      expect(auditRows[0].actorUserId).not.toBeNull();
    });
  });

  describe('GET /billing/invoices DTO-leak regression (BILLING_FDD §4/§9)', () => {
    it('never leaks companyId, providerInvoiceId, or subscriptionId on any invoice item', async () => {
      const owner = await signupOwner('owner-invoices@example.com', 'Invoices Co');
      const subscription = await makeSubscriptionLive(owner.companyId, { status: 'ACTIVE', trialEndsAt: null });

      await runWithTenantContext({ companyId: owner.companyId }, async () => {
        return await prisma.invoice.create({
          data: {
            subscriptionId: subscription.id,
            companyId: owner.companyId,
            provider: 'STRIPE',
            providerInvoiceId: 'in_secret_1',
            amount: '49.00',
            currency: 'usd',
            status: 'PAID',
            issuedAt: new Date(),
            paidAt: new Date(),
          },
        });
      });

      const res = await request(app.getHttpServer())
        .get('/billing/invoices')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(res.body.items).toHaveLength(1);
      const rawItem = res.body.items[0];
      expect(rawItem).not.toHaveProperty('companyId');
      expect(rawItem).not.toHaveProperty('providerInvoiceId');
      expect(rawItem).not.toHaveProperty('subscriptionId');
      // Positive control: the DTO-allowed fields are still present, proving this isn't an
      // empty/broken response that would trivially pass the negative assertions above.
      expect(rawItem).toMatchObject({ id: expect.any(String), amount: '49', currency: 'usd', status: 'PAID' });
    });
  });

  describe('PATCH /platform/companies/:id/payment-provider 409 guard (BILLING_FDD §5 Phase B1)', () => {
    it('rejects with 409 when a live (ACTIVE) subscription already has a real providerSubscriptionId', async () => {
      const owner = await signupOwner('owner-provider-guard-409@example.com', 'Provider Guard 409 Co');
      await makeSubscriptionLive(owner.companyId, { status: 'ACTIVE', trialEndsAt: null });
      const adminToken = await loginAsPlatformAdmin('plat-admin-provider-guard-409@example.com');

      await request(app.getHttpServer())
        .patch(`/platform/companies/${owner.companyId}/payment-provider`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ paymentProvider: 'RAZORPAY' })
        .expect(409);

      const company = await prisma.company.findUniqueOrThrow({ where: { id: owner.companyId } });
      expect(company.paymentProvider).toBe('STRIPE');
    });

    it('allows the switch through when there is no live subscription with a real providerSubscriptionId (fresh signup, provider id still null)', async () => {
      const owner = await signupOwner('owner-provider-guard-ok@example.com', 'Provider Guard OK Co');
      const adminToken = await loginAsPlatformAdmin('plat-admin-provider-guard-ok@example.com');

      // Sanity: the signup-created Subscription is live (ACTIVE, FREE) but has a null
      // providerSubscriptionId — this is exactly the "no real provider subscription to desync"
      // case the guard must let through.
      const subscription = await waitForSignupSubscription(owner.companyId);
      expect(subscription.status).toBe('ACTIVE');
      expect(subscription.providerSubscriptionId).toBeNull();

      const res = await request(app.getHttpServer())
        .patch(`/platform/companies/${owner.companyId}/payment-provider`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ paymentProvider: 'RAZORPAY' })
        .expect(200);

      expect(res.body.paymentProvider).toBe('RAZORPAY');
      const company = await prisma.company.findUniqueOrThrow({ where: { id: owner.companyId } });
      expect(company.paymentProvider).toBe('RAZORPAY');
    });
  });
});
