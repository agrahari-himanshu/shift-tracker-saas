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
import { StaffResponseDto, CreateStaffRequestDto, UpdateStaffRequestDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { StaffService } from './staff.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { AuthorizationService } from '../auth/authorization.service';

/**
 * StaffController — TDD §5
 * Nested under restaurants: /restaurants/:restaurantId/staff
 * Every route requires the caller's JWT-resolved `companyId` to be established by TenantGuard.
 * Cross-restaurant staff access returns 404, not 403 (disclosure rule).
 */
@ApiTags('staff')
@ApiBearerAuth('access-token')
@Controller('restaurants/:restaurantId/staff')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class StaffController {
  constructor(
    private readonly staffService: StaffService,
    private readonly restaurantsService: RestaurantsService,
    private readonly authorizationService: AuthorizationService,
  ) {}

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
   * GET /restaurants/:restaurantId/staff
   * List all staff for a specific restaurant.
   * Tenant scoping via PrismaService middleware applies automatically.
   * For MANAGER users, verifies they have access to this restaurant (TDD §5 line 493).
   */
  @Get()
  @Roles('OWNER', 'MANAGER')
  async listStaff(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StaffResponseDto[]> {
    // Verify restaurant exists (will throw 404 if not found or cross-tenant)
    await this.restaurantsService.getById(restaurantId);

    // For MANAGER users, verify they have access to this restaurant
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const staff = await this.staffService.listByRestaurant(restaurantId);
    return staff.map((s) => plainToInstance(StaffResponseDto, s, { excludeExtraneousValues: true }));
  }

  /**
   * GET /restaurants/:restaurantId/staff/:id
   * Read a single staff member.
   * Returns 404 if not found (cross-tenant access blocked by PrismaService middleware).
   * For MANAGER users, verifies they have access to this restaurant (TDD §5 line 493).
   */
  @Get(':id')
  @Roles('OWNER', 'MANAGER')
  async getStaff(
    @Param('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StaffResponseDto> {
    // Verify restaurant exists (will throw 404 if not found or cross-tenant)
    await this.restaurantsService.getById(restaurantId);

    // For MANAGER users, verify they have access to this restaurant
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    // Verify staff exists and belongs to this restaurant
    const staff = await this.staffService.getById(id);
    if (staff.restaurantId !== restaurantId) {
      throw new NotFoundException();
    }

    return plainToInstance(StaffResponseDto, staff, { excludeExtraneousValues: true });
  }

  /**
   * POST /restaurants/:restaurantId/staff
   * Create a new staff member for a specific restaurant.
   * Only OWNER role can create (enforced by @Roles guard, per FDD §6.4).
   * PIN is hashed server-side with bcrypt cost-8.
   * Returns 201 with the created staff member (PIN hash never exposed).
   */
  @Post()
  @Roles('OWNER')
  @Audit({ action: 'staff.created', entityType: 'Staff' })
  async createStaff(
    @Param('restaurantId') restaurantId: string,
    @Body() body: CreateStaffRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StaffResponseDto> {
    // Verify restaurant exists (will throw 404 if not found or cross-tenant)
    const restaurant = await this.restaurantsService.getById(restaurantId);

    const staff = await this.staffService.create(restaurantId, restaurant.companyId, body);
    return plainToInstance(StaffResponseDto, staff, { excludeExtraneousValues: true });
  }

  /**
   * PATCH /restaurants/:restaurantId/staff/:id
   * Update staff details.
   * Only OWNER role can update (enforced by @Roles guard, per FDD §6.4).
   * All fields are optional; unspecified fields are unchanged.
   * If PIN is updated, it is re-hashed server-side with bcrypt cost-8.
   */
  @Patch(':id')
  @Roles('OWNER')
  @Audit({ action: 'staff.updated', entityType: 'Staff' })
  async updateStaff(
    @Param('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @Body() body: UpdateStaffRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StaffResponseDto> {
    // Verify restaurant exists (will throw 404 if not found or cross-tenant)
    await this.restaurantsService.getById(restaurantId);

    // Verify staff exists and belongs to this restaurant
    const staff = await this.staffService.getById(id);
    if (staff.restaurantId !== restaurantId) {
      throw new NotFoundException();
    }

    const updated = await this.staffService.update(id, body);
    return plainToInstance(StaffResponseDto, updated, { excludeExtraneousValues: true });
  }

  /**
   * DELETE /restaurants/:restaurantId/staff/:id
   * Soft-delete a staff member (sets isDeleted flag).
   * Only OWNER role can delete (enforced by @Roles guard, per FDD §6.4).
   * Returns 204 No Content (per REST convention for delete).
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('OWNER')
  @Audit({ action: 'staff.deleted', entityType: 'Staff' })
  async deleteStaff(
    @Param('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    // Verify restaurant exists (will throw 404 if not found or cross-tenant)
    await this.restaurantsService.getById(restaurantId);

    // Verify staff exists and belongs to this restaurant
    const staff = await this.staffService.getById(id);
    if (staff.restaurantId !== restaurantId) {
      throw new NotFoundException();
    }

    await this.staffService.delete(id);
  }
}
