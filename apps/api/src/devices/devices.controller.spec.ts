import { NotFoundException } from '@nestjs/common';
import { DevicesController } from './devices.controller';

/**
 * Controller-level unit tests for the restaurant-scoped MANAGER access checks (reviewer
 * finding, MAJOR) and the redeem rate limit (reviewer finding, CRITICAL).
 *
 * These are deliberately unit tests against the controller directly, constructing an
 * `AuthenticatedUser`-shaped object with `role: 'MANAGER'` by hand, rather than e2e tests that
 * log in as a real MANAGER: this codebase currently has no way to authenticate as MANAGER end
 * to end — `CompanyMembershipRole` (prisma/schema.prisma) only defines `OWNER`, and
 * `AccessTokenPayload.role` (`../auth/strategies/jwt.strategy.ts`) is typed `'OWNER'` only. That
 * gap is a pre-existing, cross-module prerequisite (schema + auth, not devices) — flagged in the
 * final report rather than worked around here. `AuthenticatedUser.role` itself is typed as a
 * plain `string`, so the controller logic under test has no trouble accepting `'MANAGER'`; only
 * the *real* login path is currently blocked.
 */
describe('DevicesController — restaurant-scoped MANAGER access (reviewer MAJOR finding)', () => {
  function makeAuthorizationStub(canAccess: boolean) {
    return { canAccessRestaurant: jest.fn(async () => canAccess) };
  }

  function makeRateLimiterStub() {
    return { assertWithinLimit: jest.fn(async () => undefined) };
  }

  describe('generateEnrollmentCode', () => {
    it('404s (not 403) when a MANAGER lacks access to the target restaurant — never reaches DevicesService', async () => {
      const devicesService = { generateEnrollmentCode: jest.fn() };
      const authorization = makeAuthorizationStub(false);
      const controller = new DevicesController(devicesService as any, makeRateLimiterStub() as any, authorization as any);

      const user = { userId: 'u1', companyId: 'company-1', role: 'MANAGER' } as any;

      await expect(controller.generateEnrollmentCode({ restaurantId: 'restaurant-B' } as any, user)).rejects.toThrow(
        NotFoundException,
      );
      expect(authorization.canAccessRestaurant).toHaveBeenCalledWith(user, 'restaurant-B');
      expect(devicesService.generateEnrollmentCode).not.toHaveBeenCalled();
    });

    it('proceeds when a MANAGER does have access to the target restaurant', async () => {
      const devicesService = { generateEnrollmentCode: jest.fn(async () => ({ id: 'code-1', companyId: 'company-1', restaurantId: 'restaurant-A', code: '123456', expiresAt: new Date() })) };
      const authorization = makeAuthorizationStub(true);
      const controller = new DevicesController(devicesService as any, makeRateLimiterStub() as any, authorization as any);

      const user = { userId: 'u1', companyId: 'company-1', role: 'MANAGER' } as any;

      await expect(controller.generateEnrollmentCode({ restaurantId: 'restaurant-A' } as any, user)).resolves.toBeDefined();
      expect(devicesService.generateEnrollmentCode).toHaveBeenCalledWith('company-1', 'restaurant-A');
    });

    it('is a no-op access check for OWNER — never calls canAccessRestaurant', async () => {
      const devicesService = { generateEnrollmentCode: jest.fn(async () => ({ id: 'code-1', companyId: 'company-1', restaurantId: 'restaurant-B', code: '123456', expiresAt: new Date() })) };
      const authorization = makeAuthorizationStub(false);
      const controller = new DevicesController(devicesService as any, makeRateLimiterStub() as any, authorization as any);

      const user = { userId: 'u1', companyId: 'company-1', role: 'OWNER' } as any;

      await expect(controller.generateEnrollmentCode({ restaurantId: 'restaurant-B' } as any, user)).resolves.toBeDefined();
      expect(authorization.canAccessRestaurant).not.toHaveBeenCalled();
    });
  });

  describe('revoke', () => {
    it("404s (not 403) when a MANAGER lacks access to the device's own restaurant — never revokes", async () => {
      const devicesService = {
        getById: jest.fn(async () => ({ id: 'd1', companyId: 'company-1', restaurantId: 'restaurant-B' })),
        revokeDevice: jest.fn(),
      };
      const authorization = makeAuthorizationStub(false);
      const controller = new DevicesController(devicesService as any, makeRateLimiterStub() as any, authorization as any);

      const user = { userId: 'u1', companyId: 'company-1', role: 'MANAGER' } as any;

      await expect(controller.revoke('d1', user)).rejects.toThrow(NotFoundException);
      expect(devicesService.getById).toHaveBeenCalledWith('company-1', 'd1');
      expect(authorization.canAccessRestaurant).toHaveBeenCalledWith(user, 'restaurant-B');
      expect(devicesService.revokeDevice).not.toHaveBeenCalled();
    });

    it('revokes when a MANAGER does have access to the device’s restaurant', async () => {
      const devicesService = {
        getById: jest.fn(async () => ({ id: 'd1', companyId: 'company-1', restaurantId: 'restaurant-A' })),
        revokeDevice: jest.fn(async () => ({ id: 'd1', companyId: 'company-1', restaurantId: 'restaurant-A', revokedAt: new Date() })),
      };
      const authorization = makeAuthorizationStub(true);
      const controller = new DevicesController(devicesService as any, makeRateLimiterStub() as any, authorization as any);

      const user = { userId: 'u1', companyId: 'company-1', role: 'MANAGER' } as any;

      await expect(controller.revoke('d1', user)).resolves.toBeDefined();
      expect(devicesService.revokeDevice).toHaveBeenCalledWith('company-1', 'd1');
    });
  });

  describe('redeem — rate limiting (reviewer CRITICAL finding)', () => {
    it('rate-limits by IP before ever calling DevicesService.redeemEnrollmentCode', async () => {
      const devicesService = { redeemEnrollmentCode: jest.fn(async () => ({ id: 'd1', companyId: 'c1', restaurantId: 'r1', restaurantName: 'Roundhay', deviceToken: 'tok' })) };
      const rateLimiter = makeRateLimiterStub();
      const controller = new DevicesController(devicesService as any, rateLimiter as any, makeAuthorizationStub(true) as any);

      const req = { ip: '203.0.113.5' } as any;
      await controller.redeem({ code: '123456' } as any, req);

      expect(rateLimiter.assertWithinLimit).toHaveBeenCalledWith('device-redeem', '203.0.113.5', 5, 60);
    });

    it('propagates RateLimitExceededException without ever calling DevicesService when the bucket is exhausted', async () => {
      const devicesService = { redeemEnrollmentCode: jest.fn() };
      class RateLimitExceeded extends Error {}
      const rateLimiter = { assertWithinLimit: jest.fn(async () => { throw new RateLimitExceeded(); }) };
      const controller = new DevicesController(devicesService as any, rateLimiter as any, makeAuthorizationStub(true) as any);

      const req = { ip: '203.0.113.5' } as any;
      await expect(controller.redeem({ code: '123456' } as any, req)).rejects.toThrow(RateLimitExceeded);
      expect(devicesService.redeemEnrollmentCode).not.toHaveBeenCalled();
    });
  });
});
