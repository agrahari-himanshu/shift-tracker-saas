import { Controller, Get, NotFoundException, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { DeviceResponseDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { AuthorizationService } from '../auth/authorization.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { DevicesService } from './devices.service';

/**
 * RestaurantDevicesController — `GET /restaurants/:restaurantId/devices` (TDD §9).
 *
 * A separate controller (rather than a method on `DevicesController`, whose own class-level
 * prefix is `devices`) — this mirrors the existing convention this repo already uses for a
 * restaurant sub-resource with its own nested path (`StaffController` at
 * `restaurants/:restaurantId/staff`, alongside `RestaurantsController`'s own `restaurants`
 * routes), rather than trying to make one controller answer two unrelated path prefixes.
 *
 * Every route requires the caller's JWT-resolved `companyId` (via `TenantGuard`) and, for a
 * MANAGER, actual `RestaurantManager` membership for this specific restaurant (via
 * `AuthorizationService.canAccessRestaurant`, never inlined) — both a cross-tenant restaurant
 * id and a same-company-but-unmanaged restaurant 404 (never 403), per the disclosure rule.
 */
@ApiTags('devices')
@ApiBearerAuth('access-token')
@Controller('restaurants/:restaurantId/devices')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class RestaurantDevicesController {
  constructor(
    private readonly devicesService: DevicesService,
    private readonly restaurantsService: RestaurantsService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private async assertManagerAccessToRestaurant(user: AuthenticatedUser, restaurantId: string) {
    if (user.role === 'MANAGER') {
      const hasAccess = await this.authorizationService.canAccessRestaurant(user, restaurantId);
      if (!hasAccess) {
        throw new NotFoundException();
      }
    }
  }

  /**
   * GET /restaurants/:restaurantId/devices
   * Lists devices for a specific restaurant. Tenant scoping via PrismaService middleware
   * applies automatically to the underlying query; `RestaurantsService.getById` additionally
   * 404s outright for a cross-tenant restaurant id before any device lookup happens.
   */
  @Get()
  @Roles('OWNER', 'MANAGER')
  async listDevices(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DeviceResponseDto[]> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const devices = await this.devicesService.listByRestaurant(restaurantId);
    return devices.map((d) => plainToInstance(DeviceResponseDto, d, { excludeExtraneousValues: true }));
  }
}
