import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { StripeAdapter } from '@shift-tracker/payment-providers';
import { BillingEventProcessor } from '../src/billing/billing-event.processor';

/**
 * BILLING_FDD §6/§12's named webhook-idempotency test: "replaying an identical payload twice
 * must not double-process." Mirrors `device-trust.e2e-spec.ts`'s concurrent-redemption shape,
 * adapted for webhooks: signature verification is stubbed via `overrideProvider(StripeAdapter)`
 * (same DI-override pattern `schedules-ai.e2e-spec.ts` uses for `GEMINI_SCHEDULE_CLIENT`) so
 * this suite exercises `BillingWebhooksController`'s real DB-write/idempotency path — the
 * `(provider, providerEventId)` unique-constraint mechanism itself — without needing a real
 * Stripe signing secret or a live Stripe sandbox (that's `stripe.adapter.spec.ts`'s job, per
 * BILLING_FDD §12's adapter contract suite).
 */
describe('billing-webhooks (e2e) — BILLING_FDD §6/§12/§15', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let stripeAdapterStub: {
    verifyWebhookSignature: jest.Mock;
    parseWebhookEvent: jest.Mock;
  };

  beforeAll(async () => {
    stripeAdapterStub = {
      verifyWebhookSignature: jest.fn().mockReturnValue(true),
      parseWebhookEvent: jest.fn(),
    };
    app = await createTestApp((builder) => builder.overrideProvider(StripeAdapter).useValue(stripeAdapterStub));
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
    jest.clearAllMocks();
    stripeAdapterStub.verifyWebhookSignature.mockReturnValue(true);
  });

  afterAll(async () => {
    await app.close();
  });

  function normalizedEvent(overrides: Record<string, unknown> = {}) {
    return {
      type: 'SUBSCRIPTION_CANCELED',
      providerEventId: 'evt_dup_1',
      providerSubscriptionId: 'sub_dup_1',
      ...overrides,
    };
  }

  it('replaying an identical payload twice inserts exactly one BillingEvent row and enqueues exactly one job (second delivery is a no-op 200)', async () => {
    stripeAdapterStub.parseWebhookEvent.mockReturnValue(normalizedEvent());
    const processor = app.get(BillingEventProcessor);
    const enqueueSpy = jest.spyOn(processor, 'enqueueProcessEvent').mockResolvedValue(undefined);

    const [first, second] = await Promise.all([
      request(app.getHttpServer()).post('/billing/webhooks/stripe').send({ any: 'payload' }),
      request(app.getHttpServer()).post('/billing/webhooks/stripe').send({ any: 'payload' }),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const rows = await prisma.billingEvent.findMany({ where: { providerEventId: 'evt_dup_1', provider: 'STRIPE' } });
    expect(rows).toHaveLength(1);
    expect(enqueueSpy).toHaveBeenCalledTimes(1);

    enqueueSpy.mockRestore();
  });

  it('sequential replay of the same payload also results in exactly one BillingEvent row and one enqueued job', async () => {
    stripeAdapterStub.parseWebhookEvent.mockReturnValue(normalizedEvent({ providerEventId: 'evt_dup_2', providerSubscriptionId: 'sub_dup_2' }));
    const processor = app.get(BillingEventProcessor);
    const enqueueSpy = jest.spyOn(processor, 'enqueueProcessEvent').mockResolvedValue(undefined);

    await request(app.getHttpServer()).post('/billing/webhooks/stripe').send({ any: 'payload' }).expect(200);
    await request(app.getHttpServer()).post('/billing/webhooks/stripe').send({ any: 'payload' }).expect(200);

    const rows = await prisma.billingEvent.findMany({ where: { providerEventId: 'evt_dup_2', provider: 'STRIPE' } });
    expect(rows).toHaveLength(1);
    expect(enqueueSpy).toHaveBeenCalledTimes(1);

    enqueueSpy.mockRestore();
  });

  it('rejects (401) and writes nothing when signature verification fails', async () => {
    stripeAdapterStub.verifyWebhookSignature.mockReturnValue(false);
    stripeAdapterStub.parseWebhookEvent.mockReturnValue(normalizedEvent({ providerEventId: 'evt_bad_sig' }));

    await request(app.getHttpServer()).post('/billing/webhooks/stripe').send({ any: 'payload' }).expect(401);

    const rows = await prisma.billingEvent.findMany({ where: { providerEventId: 'evt_bad_sig' } });
    expect(rows).toHaveLength(0);
  });
});
