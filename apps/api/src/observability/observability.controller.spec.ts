import { HttpStatus } from '@nestjs/common';
import { RateLimiterService, RateLimitExceededException } from '@shift-tracker/rate-limiter';
import { ObservabilityController } from './observability.controller';

/**
 * Controller-level unit tests for `POST /client-errors`.
 *
 * Follows the exact pattern `devices.controller.spec.ts` uses for its own unauthenticated,
 * rate-limited route (`redeem`): construct the controller directly with hand-built
 * service/rate-limiter collaborators, no full Nest bootstrap, no real Redis.
 */
describe('ObservabilityController', () => {
  function makeServiceStub() {
    return { reportClientError: jest.fn() };
  }

  function makeRateLimiterStub() {
    return { assertWithinLimit: jest.fn(async () => undefined) };
  }

  const validBody = {
    message: 'TypeError: cannot read properties of undefined',
    stack: 'TypeError: ...',
    url: 'https://admin.example.com/dashboard',
    userAgent: 'Mozilla/5.0 (test)',
    appName: 'web-admin',
  } as any;

  it('rate-limits by IP (scoped with companyId, if present) before ever calling ObservabilityService', async () => {
    const service = makeServiceStub();
    const rateLimiter = makeRateLimiterStub();
    const controller = new ObservabilityController(service as any, rateLimiter as any);

    const req = { ip: '203.0.113.9' } as any;
    await controller.reportClientError({ ...validBody, companyId: 'company-1' }, req);

    expect(rateLimiter.assertWithinLimit).toHaveBeenCalledWith('client-errors', 'company-1:203.0.113.9', 20, 60);
    expect(service.reportClientError).toHaveBeenCalledWith(expect.objectContaining({ companyId: 'company-1' }));
  });

  it('scopes by IP alone when no companyId is supplied', async () => {
    const service = makeServiceStub();
    const rateLimiter = makeRateLimiterStub();
    const controller = new ObservabilityController(service as any, rateLimiter as any);

    const req = { ip: '203.0.113.9' } as any;
    await controller.reportClientError(validBody, req);

    expect(rateLimiter.assertWithinLimit).toHaveBeenCalledWith('client-errors', '203.0.113.9', 20, 60);
  });

  it('propagates RateLimitExceededException (429) without ever calling ObservabilityService when the bucket is exhausted', async () => {
    const service = makeServiceStub();
    const rateLimiter = { assertWithinLimit: jest.fn(async () => { throw new RateLimitExceededException(); }) };
    const controller = new ObservabilityController(service as any, rateLimiter as any);

    const req = { ip: '203.0.113.9' } as any;
    await expect(controller.reportClientError(validBody, req)).rejects.toThrow(RateLimitExceededException);
    expect(service.reportClientError).not.toHaveBeenCalled();
  });

  it('rejects the request past the real RateLimiterService threshold (20/60s) with 429, leaving a different IP unaffected', async () => {
    // Real RateLimiterService backed by an in-memory stand-in cache — same counting semantics
    // as the Redis-backed RateLimitCacheService (`throttle:client-errors:<scope>`), without Redis.
    const counters = new Map<string, number>();
    const inMemoryCache = {
      incrementCounter: jest.fn(async (name: string, scope: string) => {
        const key = `${name}:${scope}`;
        const next = (counters.get(key) ?? 0) + 1;
        counters.set(key, next);
        return next;
      }),
    };
    const rateLimiter = new RateLimiterService(inMemoryCache as any);
    const service = makeServiceStub();
    const controller = new ObservabilityController(service as any, rateLimiter as any);

    const req = { ip: '203.0.113.9' } as any;
    for (let i = 0; i < 20; i++) {
      await controller.reportClientError(validBody, req);
    }
    expect(service.reportClientError).toHaveBeenCalledTimes(20);

    await expect(controller.reportClientError(validBody, req)).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(service.reportClientError).toHaveBeenCalledTimes(20);

    // A different IP's own bucket is untouched.
    const otherReq = { ip: '198.51.100.2' } as any;
    await expect(controller.reportClientError(validBody, otherReq)).resolves.toBeUndefined();
    expect(service.reportClientError).toHaveBeenCalledTimes(21);
  });
});
