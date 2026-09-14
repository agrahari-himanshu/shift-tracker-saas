import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  RestaurantResponseDto,
  CreateRestaurantRequestDto,
  UpdateRestaurantRequestDto,
} from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { RestaurantsService } from './restaurants.service';
import { RestaurantManagerService } from './restaurant-manager.service';
import { AuthorizationService } from '../auth/authorization.service';

/**
 * RestaurantsController — TDD §5
 * Every route requires the caller's JWT-resolved `companyId` to be established by TenantGuard.
 * Cross-tenant access returns 404, not 403 (disclosure rule).
 * Only OWNER role can create/update/delete restaurants (enforced by @Roles guard).
 */
@ApiTags('restaurants')
@ApiBearerAuth('access-token')
@Controller('restaurants')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class RestaurantsController {
  constructor(
    private readonly restaurantsService: RestaurantsService,
    private readonly restaurantManagerService: RestaurantManagerService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private assertOwnRestaurant(user: AuthenticatedUser, restaurant?: { companyId: string }) {
    if (user.companyId !== (restaurant?.companyId ?? user.companyId)) {
      throw new NotFoundException();
    }
  }

  /**
   * Helper to verify MANAGER users have access to a specific restaurant (TDD §5 line 493).
   * For OWNER users, this is a no-op (they can access all restaurants in their company).
   * For MANAGER users, verifies they have RestaurantManager membership.
   * Returns 404 when access is denied (disclosure rule).
   */
  private async assertManagerAccessToRestaurant(user: AuthenticatedUser, restaurantId: string) {
    if (user.role === 'MANAGER') {
      const hasAccess = await this.authorizationService.canAccessRestaurant(user, restaurantId);
      if (!hasAccess) {
        throw new NotFoundException();
      }
    }
  }

  /**
   * GET /restaurants
   * List restaurants for the current company (tenant). Tenant scoping via PrismaService
   * middleware applies automatically on top of this.
   *
   * Scoping delegates entirely to `AuthorizationService.getAccessibleRestaurantIds` (never an
   * inline role comparison here) — `OWNER`/`PLATFORM_ADMIN` get `null` (company-wide), `MANAGER`
   * gets their own `RestaurantManager` restaurant ids (possibly empty), matching
   * `GET /companies/:id/audit-log` and `GET /companies/:id/reports/dashboard`'s existing
   * OWNER-vs-MANAGER scoping shape (TDD §18.2/§5). Fixes the known gap where a MANAGER's list
   * previously included restaurants they don't manage.
   */
  @Get()
  @Roles('OWNER', 'MANAGER')
  async listRestaurants(@CurrentUser() user: AuthenticatedUser): Promise<RestaurantResponseDto[]> {
    const restaurantIds = await this.authorizationService.getAccessibleRestaurantIds(user, user.companyId!);
    const restaurants = await this.restaurantsService.list(restaurantIds);
    return restaurants.map((r) => plainToInstance(RestaurantResponseDto, r, { excludeExtraneousValues: true }));
  }

  /**
   * GET /restaurants/:id
   * Read a single restaurant.
   * Returns 404 if not found (cross-tenant access blocked by PrismaService middleware).
   * For MANAGER users, verifies they have access to this restaurant (TDD §5 line 493).
   */
  @Get(':id')
  @Roles('OWNER', 'MANAGER')
  async getRestaurant(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RestaurantResponseDto> {
    const restaurant = await this.restaurantsService.getById(id);
    await this.assertManagerAccessToRestaurant(user, id);
    return plainToInstance(RestaurantResponseDto, restaurant, { excludeExtraneousValues: true });
  }

  /**
   * POST /restaurants
   * Create a new restaurant for the current company.
   * Only OWNER role can create (enforced by @Roles guard).
   * Validates timezone is a valid IANA identifier.
   * Returns 201 with the created restaurant.
   */
  @Post()
  @Roles('OWNER')
  @Audit({ action: 'restaurant.created', entityType: 'Restaurant' })
  async createRestaurant(
    @Body() body: CreateRestaurantRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RestaurantResponseDto> {
    const restaurant = await this.restaurantsService.create(user.companyId!, body);
    return plainToInstance(RestaurantResponseDto, restaurant, { excludeExtraneousValues: true });
  }

  /**
   * PATCH /restaurants/:id
   * Update restaurant details.
   * Only OWNER role can update (enforced by @Roles guard).
   * All fields are optional; unspecified fields are unchanged.
   * Note: MANAGER access is not allowed for this endpoint (only OWNER).
   */
  @Patch(':id')
  @Roles('OWNER')
  @Audit({ action: 'restaurant.updated', entityType: 'Restaurant' })
  async updateRestaurant(
    @Param('id') id: string,
    @Body() body: UpdateRestaurantRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RestaurantResponseDto> {
    // Verify restaurant belongs to this company (cross-tenant check)
    const restaurant = await this.restaurantsService.getById(id);
    this.assertOwnRestaurant(user, restaurant);

    const updated = await this.restaurantsService.update(id, body);
    return plainToInstance(RestaurantResponseDto, updated, { excludeExtraneousValues: true });
  }

  /**
   * DELETE /restaurants/:id
   * Soft-delete a restaurant (sets isDeleted flag).
   * Only OWNER role can delete (enforced by @Roles guard).
   * Returns the deleted restaurant (including the updated isDeleted/updatedAt fields).
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('OWNER')
  @Audit({ action: 'restaurant.deleted', entityType: 'Restaurant' })
  async deleteRestaurant(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RestaurantResponseDto> {
    // Verify restaurant belongs to this company (cross-tenant check)
    const restaurant = await this.restaurantsService.getById(id);
    this.assertOwnRestaurant(user, restaurant);

    const deleted = await this.restaurantsService.delete(id);
    return plainToInstance(RestaurantResponseDto, deleted, { excludeExtraneousValues: true });
  }

  /**
   * DELETE /restaurants/:id/managers/:userId
   * Revoke a user's manager access to a restaurant (TDD §6.5 line 481, 522).
   * OWNER can revoke any manager from any restaurant in their company.
   * MANAGER can revoke managers from restaurants they themselves manage (TDD §6.5 line 522).
   * Returns 204 No Content on success.
   * Returns 404 if the manager assignment/restaurant/user is not found (disclosure rule).
   */
  @Delete(':restaurantId/managers/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'RestaurantManager.deleted', entityType: 'RestaurantManager', entityIdFrom: 'param', entityIdParam: 'userId' })
  async revokeRestaurantManager(
    @Param('restaurantId') restaurantId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    // For MANAGER users, verify they have access to this restaurant
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    // Revoke the manager assignment (will throw 404 if not found or company doesn't match)
    await this.restaurantManagerService.revokeManager(user.companyId!, restaurantId, userId);
  }
}
