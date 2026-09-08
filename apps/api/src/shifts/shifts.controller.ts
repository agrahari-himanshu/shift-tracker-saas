import { Body, Controller, Delete, Get, HttpCode, HttpStatus, NotFoundException, Param, Patch, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { ShiftResponseDto, CreateShiftRequestDto, UpdateShiftRequestDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { ShiftsService } from './shifts.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { AuthorizationService } from '../auth/authorization.service';

/**
 * ShiftsController — TDD §3/§5. Nested under restaurants: `/restaurants/:restaurantId/shifts`,
 * mirroring `StaffController`'s convention exactly. Unlike `Staff` (FDD §6.4: creation is
 * `OWNER`-only, since it's tied to PIN/payroll setup), day-to-day scheduling is a `MANAGER`
 * duty for their own restaurant — this module allows both `OWNER` and `MANAGER` (own
 * restaurant only) for every CRUD action, consistent with "standard CRUD" per TDD §5's table
 * note; nothing in the TDD/FDD restricts Shift writes to `OWNER`-only the way it does for Staff.
 */
@ApiTags('shifts')
@ApiBearerAuth('access-token')
@Controller('restaurants/:restaurantId/shifts')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class ShiftsController {
  constructor(
    private readonly shiftsService: ShiftsService,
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

  @Get()
  @Roles('OWNER', 'MANAGER')
  async listShifts(@Param('restaurantId') restaurantId: string, @CurrentUser() user: AuthenticatedUser): Promise<ShiftResponseDto[]> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const shifts = await this.shiftsService.listByRestaurant(restaurantId);
    return shifts.map((s) => plainToInstance(ShiftResponseDto, s, { excludeExtraneousValues: true }));
  }

  @Get(':id')
  @Roles('OWNER', 'MANAGER')
  async getShift(
    @Param('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShiftResponseDto> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const shift = await this.shiftsService.getById(id);
    if (shift.restaurantId !== restaurantId) {
      throw new NotFoundException();
    }
    return plainToInstance(ShiftResponseDto, shift, { excludeExtraneousValues: true });
  }

  @Post()
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'shift.created', entityType: 'Shift' })
  async createShift(
    @Param('restaurantId') restaurantId: string,
    @Body() body: CreateShiftRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShiftResponseDto> {
    const restaurant = await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const shift = await this.shiftsService.create(restaurantId, restaurant.companyId, body);
    return plainToInstance(ShiftResponseDto, shift, { excludeExtraneousValues: true });
  }

  @Patch(':id')
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'shift.updated', entityType: 'Shift' })
  async updateShift(
    @Param('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @Body() body: UpdateShiftRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShiftResponseDto> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const shift = await this.shiftsService.getById(id);
    if (shift.restaurantId !== restaurantId) {
      throw new NotFoundException();
    }

    const updated = await this.shiftsService.update(id, body);
    return plainToInstance(ShiftResponseDto, updated, { excludeExtraneousValues: true });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'shift.deleted', entityType: 'Shift' })
  async deleteShift(
    @Param('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const shift = await this.shiftsService.getById(id);
    if (shift.restaurantId !== restaurantId) {
      throw new NotFoundException();
    }

    await this.shiftsService.delete(id);
  }
}
