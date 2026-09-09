import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ApiClient, ApiError } from './http-client';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('ApiClient error handling', () => {
  const client = new ApiClient({ baseUrl: 'http://localhost:3000' });

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('throws an ApiError carrying the HTTP status and backend errorCode', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse(409, { statusCode: 409, errorCode: 'ENROLLMENT_CODE_ALREADY_CONSUMED', message: 'This enrollment code has already been redeemed.' }),
    );

    await expect(client.post('/devices/redeem', { code: '123456' })).rejects.toMatchObject({
      message: 'This enrollment code has already been redeemed.',
      status: 409,
      errorCode: 'ENROLLMENT_CODE_ALREADY_CONSUMED',
    });
  });

  it('is an instance of ApiError (still catchable as a plain Error by existing callers)', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(400, { statusCode: 400, message: 'Bad request' }));

    try {
      await client.get('/anything');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err).toBeInstanceOf(Error);
      expect((err as ApiError).status).toBe(400);
      expect((err as ApiError).errorCode).toBeUndefined();
    }
  });

  it('falls back to a status-text message when the body is not JSON', async () => {
    const response = new Response('not json', { status: 500, statusText: 'Internal Server Error' });
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(response);

    await expect(client.get('/anything')).rejects.toMatchObject({
      message: 'HTTP 500: Internal Server Error',
      status: 500,
    });
  });
});

describe('ApiClient 401 retry-once', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retries the request once after onUnauthorized resolves true', async () => {
    const onUnauthorized = vi.fn().mockResolvedValue(true);
    const client = new ApiClient({ baseUrl: 'http://localhost:3000', onUnauthorized });
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse(401, { statusCode: 401, message: 'Unauthorized' }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const result = await client.get('/anything');

    expect(result).toEqual({ ok: true });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not retry a second time if the retried request also 401s', async () => {
    const onUnauthorized = vi.fn().mockResolvedValue(true);
    const client = new ApiClient({ baseUrl: 'http://localhost:3000', onUnauthorized });
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(401, { statusCode: 401, message: 'Unauthorized' }));

    await expect(client.get('/anything')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('propagates the 401 without retrying when onUnauthorized resolves false', async () => {
    const onUnauthorized = vi.fn().mockResolvedValue(false);
    const client = new ApiClient({ baseUrl: 'http://localhost:3000', onUnauthorized });
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(401, { statusCode: 401, message: 'Unauthorized' }));

    await expect(client.get('/anything')).rejects.toMatchObject({ status: 401 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('dedupes concurrent 401s onto a single onUnauthorized call', async () => {
    let resolveRefresh: (value: boolean) => void = () => {};
    const onUnauthorized = vi.fn().mockImplementation(() => new Promise<boolean>((resolve) => (resolveRefresh = resolve)));
    const client = new ApiClient({ baseUrl: 'http://localhost:3000', onUnauthorized });
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(401, { statusCode: 401, message: 'Unauthorized' }));

    const first = client.get('/one');
    const second = client.get('/two');
    await Promise.resolve();
    await Promise.resolve();
    resolveRefresh(false);

    await expect(first).rejects.toMatchObject({ status: 401 });
    await expect(second).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
