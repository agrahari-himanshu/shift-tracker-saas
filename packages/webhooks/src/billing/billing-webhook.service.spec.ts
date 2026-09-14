import { Prisma } from '@prisma/client';
import { WebhookUnmappedEventError } from '../webhook.errors';
import { BillingWebhookService } from './billing-webhook.service';

function makeAdapterStub() {
  return {
    verifyWebhookSignature: jest.fn().mockReturnValue(true),
    parseWebhookEvent: jest.fn(),
  };
}

function makePrismaStub() {
  return {
    billingEvent: { create: jest.fn() },
  };
}

function makeLoggerStub() {
  return { info: jest.fn(), warn: jest.fn(), error: jest.fn(), setContext: jest.fn() };
}

function makeProcessorStub() {
  return { enqueueProcessEvent: jest.fn() };
}

describe('BillingWebhookService', () => {
  const rawBody = Buffer.from('{}');
  const headers = { 'stripe-signature': 'sig' };

  it('delegates signature verification to the bound adapter', () => {
    const adapter = makeAdapterStub();
    const service = new BillingWebhookService(
      'STRIPE',
      adapter as any,
      makePrismaStub() as any,
      makeProcessorStub() as any,
      makeLoggerStub() as any,
    );

    expect((service as any).verifySignature(rawBody, headers)).toBe(true);
    expect(adapter.verifyWebhookSignature).toHaveBeenCalledWith(rawBody, headers);
  });

  it('wraps an adapter parse failure as WebhookUnmappedEventError', () => {
    const adapter = makeAdapterStub();
    adapter.parseWebhookEvent.mockImplementation(() => {
      throw new Error('no mapping for this event type');
    });
    const service = new BillingWebhookService(
      'STRIPE',
      adapter as any,
      makePrismaStub() as any,
      makeProcessorStub() as any,
      makeLoggerStub() as any,
    );

    expect(() => (service as any).parseEvent(rawBody, headers)).toThrow(WebhookUnmappedEventError);
  });

  it('persist returns isDuplicate:true on a P2002 conflict without throwing', async () => {
    const prisma = makePrismaStub();
    prisma.billingEvent.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: '5.0.0' }),
    );
    const logger = makeLoggerStub();
    const service = new BillingWebhookService('STRIPE', makeAdapterStub() as any, prisma as any, makeProcessorStub() as any, logger as any);

    const result = await (service as any).persist({ providerEventId: 'evt_1', type: 'SUBSCRIPTION_CREATED' });

    expect(result.isDuplicate).toBe(true);
    expect(logger.info).toHaveBeenCalled();
  });

  it('persist creates a BillingEvent row with companyId null on the normal path', async () => {
    const prisma = makePrismaStub();
    prisma.billingEvent.create.mockResolvedValue({ id: 'be-1' });
    const service = new BillingWebhookService(
      'STRIPE',
      makeAdapterStub() as any,
      prisma as any,
      makeProcessorStub() as any,
      makeLoggerStub() as any,
    );

    const result = await (service as any).persist({ providerEventId: 'evt_1', type: 'SUBSCRIPTION_CREATED' });

    expect(result).toEqual({ id: 'be-1', isDuplicate: false });
    expect(prisma.billingEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ provider: 'STRIPE', companyId: null }) }),
    );
  });

  it('enqueue delegates to BillingEventProcessor.enqueueProcessEvent', async () => {
    const processor = makeProcessorStub();
    const service = new BillingWebhookService(
      'STRIPE',
      makeAdapterStub() as any,
      makePrismaStub() as any,
      processor as any,
      makeLoggerStub() as any,
    );

    await (service as any).enqueue('be-1');

    expect(processor.enqueueProcessEvent).toHaveBeenCalledWith('be-1');
  });
});
