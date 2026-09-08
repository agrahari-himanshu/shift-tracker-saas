import { NotFoundException } from '@nestjs/common';
import { RestaurantDevicesController } from './restaurant-devices.controller';

/**
 * Controller-level unit test for `GET /restaurants/:restaurantId/devices`'s restaurant-scoped
 * MANAGER access check. Unit-level for the same reason as `devices.controller.spec.ts` — see
 * that file's doc comment for why this isn't an e2e test with a real MANAGER login.
 */
describe('RestaurantDevicesController.listDevices', () => {
  function makeControllerAndDeps(opts: { canAccess?: boolean; restaurant?: { companyId: string } | null } = {}) {
    const restaurantsService = { getById: jest.fn(async () => opts.restaurant ?? { id: 'restaurant-1', companyId: 'company-1' }) };
    const devicesService = { listByRestaurant: jest.fn(async () => [{ id: 'd1', restaurantId: 'restaurant-1', companyId: 'company-1' }]) };
    const authorizationService = { canAccessRestaurant: jest.fn(async () => opts.canAccess ?? true) };
    const controller = new RestaurantDevicesController(devicesService as any, restaurantsService as any, authorizationService as any);
    return { controller, devicesService, restaurantsService, authorizationService };
  }

  it('lists devices for OWNER without needing a restaurant-membership check', async () => {
    const { controller, devicesService, authorizationService } = makeControllerAndDeps();
    const user = { userId: 'u1', companyId: 'company-1', role: 'OWNER' } as any;

    const result = await controller.listDevices('restaurant-1', user);

    expect(result).toHaveLength(1);
    expect(devicesService.listByRestaurant).toHaveBeenCalledWith('restaurant-1');
    expect(authorizationService.canAccessRestaurant).not.toHaveBeenCalled();
  });

  it('404s (not 403) for a MANAGER without access to the restaurant, never listing devices', async () => {
    const { controller, devicesService, authorizationService } = makeControllerAndDeps({ canAccess: false });
    const user = { userId: 'u1', companyId: 'company-1', role: 'MANAGER' } as any;

    await expect(controller.listDevices('restaurant-1', user)).rejects.toThrow(NotFoundException);
    expect(authorizationService.canAccessRestaurant).toHaveBeenCalledWith(user, 'restaurant-1');
    expect(devicesService.listByRestaurant).not.toHaveBeenCalled();
  });

  it('lists devices for a MANAGER who does have access', async () => {
    const { controller, devicesService } = makeControllerAndDeps({ canAccess: true });
    const user = { userId: 'u1', companyId: 'company-1', role: 'MANAGER' } as any;

    const result = await controller.listDevices('restaurant-1', user);

    expect(result).toHaveLength(1);
    expect(devicesService.listByRestaurant).toHaveBeenCalledWith('restaurant-1');
  });
});
