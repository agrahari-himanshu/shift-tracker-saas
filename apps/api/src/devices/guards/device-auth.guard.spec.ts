import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { CompanySuspendedException } from '@shift-tracker/exceptions';
import { DeviceAuthGuard } from './device-auth.guard';

const verifiedDevice = { id: 'device-1', restaurantId: 'restaurant-1', companyId: 'company-1' };

function makeDevicesServiceStub(device: typeof verifiedDevice = verifiedDevice) {
  return { verifyDeviceToken: jest.fn(async () => device) };
}

function makeCompanySuspensionStub(opts: { suspended?: boolean } = {}) {
  return {
    assertNotSuspended: jest.fn(async () => {
      if (opts.suspended) {
        throw new CompanySuspendedException();
      }
    }),
  };
}

function makeContext(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('DeviceAuthGuard — company suspension (TDD §4.1/§9, FDD §4.3/§7.3)', () => {
  it('rejects with 403 (CompanySuspendedException) when the device token verifies but its owning company is suspended', async () => {
    const devicesService = makeDevicesServiceStub();
    const companySuspension = makeCompanySuspensionStub({ suspended: true });
    const guard = new DeviceAuthGuard(devicesService as any, companySuspension as any);
    const request = { headers: { authorization: 'Bearer signed-token' } };

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(CompanySuspendedException);

    expect(devicesService.verifyDeviceToken).toHaveBeenCalledWith('signed-token');
    // Reuses the exact same shared check TenantGuard delegates to — never an inline
    // `company.status`/`suspendedAt` comparison in the guard itself.
    expect(companySuspension.assertNotSuspended).toHaveBeenCalledWith('company-1');
    // A rejected request must never get a populated `req.device` — downstream handlers should
    // have no way to observe a suspended company's device as authenticated.
    expect((request as any).device).toBeUndefined();
  });

  it('allows a valid device token through when its owning company is active, attaching the thin req.device payload', async () => {
    const devicesService = makeDevicesServiceStub();
    const companySuspension = makeCompanySuspensionStub({ suspended: false });
    const guard = new DeviceAuthGuard(devicesService as any, companySuspension as any);
    const request = { headers: { authorization: 'Bearer signed-token' } };

    const result = await guard.canActivate(makeContext(request));

    expect(result).toBe(true);
    expect(companySuspension.assertNotSuspended).toHaveBeenCalledWith('company-1');
    expect((request as any).device).toEqual(verifiedDevice);
  });

  it('still throws UnauthorizedException for a missing token, without ever reaching the suspension check', async () => {
    const devicesService = makeDevicesServiceStub();
    const companySuspension = makeCompanySuspensionStub();
    const guard = new DeviceAuthGuard(devicesService as any, companySuspension as any);
    const request = { headers: {} };

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(UnauthorizedException);
    expect(companySuspension.assertNotSuspended).not.toHaveBeenCalled();
  });
});
