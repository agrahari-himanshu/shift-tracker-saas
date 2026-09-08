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
