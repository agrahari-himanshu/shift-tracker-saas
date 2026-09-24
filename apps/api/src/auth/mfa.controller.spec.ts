import { MfaController } from './mfa.controller';

/**
 * Controller-level unit test for `GET /auth/mfa/status` — follows the same pattern
 * `observability.controller.spec.ts` uses for its own route: construct the controller directly
 * with hand-built collaborators, no full Nest bootstrap, no real Redis/DB.
 */
describe('MfaController.status', () => {
  function makeMfaServiceStub(enabled: boolean) {
    return { isEnabled: jest.fn(async () => enabled) } as any;
  }

  const prisma = {} as any;
  const rateLimiter = { isExceeded: jest.fn(async () => false), recordOccurrence: jest.fn() } as any;
  const user = { userId: 'user-1' } as any;

  it('returns { enabled: true } once UserMfa.enabledAt is set for this account', async () => {
    const mfaService = makeMfaServiceStub(true);
    const controller = new MfaController(mfaService, prisma, rateLimiter);

    const result = await controller.status(user);

    expect(mfaService.isEnabled).toHaveBeenCalledWith('user-1');
    expect(result).toEqual({ enabled: true });
  });

  it('returns { enabled: false } with no UserMfa row, or a pending (unconfirmed) enrollment', async () => {
    const mfaService = makeMfaServiceStub(false);
    const controller = new MfaController(mfaService, prisma, rateLimiter);

    const result = await controller.status(user);

    expect(result).toEqual({ enabled: false });
  });

  it('is not rate-limited — a read of an existing field is not a brute-forceable secret check', async () => {
    const mfaService = makeMfaServiceStub(true);
    const controller = new MfaController(mfaService, prisma, rateLimiter);

    await controller.status(user);

    expect(rateLimiter.isExceeded).not.toHaveBeenCalled();
  });
});
