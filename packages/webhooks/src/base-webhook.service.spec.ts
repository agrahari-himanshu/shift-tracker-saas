import { BaseWebhookService } from './base-webhook.service';
import { WebhookSignatureError, WebhookUnmappedEventError } from './webhook.errors';

interface TestEvent {
  id: string;
  type: string;
}

class TestWebhookService extends BaseWebhookService<TestEvent> {
  verifySignatureImpl = jest.fn<boolean, [Buffer, Record<string, string>]>().mockReturnValue(true);
  parseEventImpl = jest
    .fn<TestEvent, [Buffer, Record<string, string>]>()
    .mockReturnValue({ id: 'evt_1', type: 'SOMETHING' });
  persistImpl = jest
    .fn<Promise<{ id: string; isDuplicate: boolean }>, [TestEvent]>()
    .mockResolvedValue({ id: 'evt_1', isDuplicate: false });
  enqueueImpl = jest.fn<Promise<void>, [string]>().mockResolvedValue(undefined);

  protected verifySignature(rawBody: Buffer, headers: Record<string, string>): boolean {
    return this.verifySignatureImpl(rawBody, headers);
  }

  protected parseEvent(rawBody: Buffer, headers: Record<string, string>): TestEvent {
    return this.parseEventImpl(rawBody, headers);
  }

  protected async persist(event: TestEvent): Promise<{ id: string; isDuplicate: boolean }> {
    return this.persistImpl(event);
  }

  protected async enqueue(id: string): Promise<void> {
    return this.enqueueImpl(id);
  }
}

describe('BaseWebhookService.receive (template-method contract)', () => {
  const rawBody = Buffer.from('{}');
  const headers = { 'x-signature': 'sig' };

  it('throws WebhookSignatureError and never parses/persists/enqueues when verification fails', async () => {
    const service = new TestWebhookService();
    service.verifySignatureImpl.mockReturnValue(false);

    await expect(service.receive(rawBody, headers)).rejects.toThrow(WebhookSignatureError);

    expect(service.parseEventImpl).not.toHaveBeenCalled();
    expect(service.persistImpl).not.toHaveBeenCalled();
    expect(service.enqueueImpl).not.toHaveBeenCalled();
  });

  it('returns { status: "unmapped" } and persists nothing when parseEvent throws WebhookUnmappedEventError', async () => {
    const service = new TestWebhookService();
    service.parseEventImpl.mockImplementation(() => {
      throw new WebhookUnmappedEventError();
    });

    const result = await service.receive(rawBody, headers);

    expect(result).toEqual({ status: 'unmapped' });
    expect(service.persistImpl).not.toHaveBeenCalled();
    expect(service.enqueueImpl).not.toHaveBeenCalled();
  });

  it('rethrows a non-WebhookUnmappedEventError thrown from parseEvent', async () => {
    const service = new TestWebhookService();
    const boom = new Error('boom');
    service.parseEventImpl.mockImplementation(() => {
      throw boom;
    });

    await expect(service.receive(rawBody, headers)).rejects.toThrow(boom);
    expect(service.persistImpl).not.toHaveBeenCalled();
  });

  it('skips enqueue and returns { status: "duplicate" } when persist reports isDuplicate', async () => {
    const service = new TestWebhookService();
    service.persistImpl.mockResolvedValue({ id: 'evt_1', isDuplicate: true });

    const result = await service.receive(rawBody, headers);

    expect(result).toEqual({ status: 'duplicate', event: { id: 'evt_1', type: 'SOMETHING' }, id: 'evt_1' });
    expect(service.enqueueImpl).not.toHaveBeenCalled();
  });

  it('persists and enqueues on the normal, non-duplicate path, returning { status: "processed" }', async () => {
    const service = new TestWebhookService();

    const result = await service.receive(rawBody, headers);

    expect(service.persistImpl).toHaveBeenCalledWith({ id: 'evt_1', type: 'SOMETHING' });
    expect(service.enqueueImpl).toHaveBeenCalledWith('evt_1');
    expect(result).toEqual({ status: 'processed', event: { id: 'evt_1', type: 'SOMETHING' }, id: 'evt_1' });
  });
});
