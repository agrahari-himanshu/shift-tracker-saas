import { Body, Controller, Get, HttpCode, HttpStatus, NotFoundException, Param, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { EraseSubjectRequestDto, StaffDataExportResponseDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { AuthorizationService } from '../auth/authorization.service';
import { DataExportService } from './data-export.service';
import { DataErasureService } from './data-erasure.service';

/**
 * FDD/TDD §8.2 (2026-09-24 GDPR/CCPA revision) — per-`Staff`-subject export and erasure.
 * Nested under restaurants, exactly like `StaffController`, so the same tenant/cross-restaurant
 * 404 discipline applies. Erasure is OWNER-only (irreversible, company-wide-impacting action);
 * export is OWNER/MANAGER, matching who can already read a `Staff` row (`StaffController`).
 */
@ApiTags('data-lifecycle')
@ApiBearerAuth('access-token')
@Controller('restaurants/:restaurantId/staff/:staffId')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class StaffDataLifecycleController {
  constructor(
    private readonly dataExportService: DataExportService,
    private readonly erasureService: DataErasureService,
    private readonly restaurantsService: RestaurantsService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private async assertManagerAccessToRestaurant(user: AuthenticatedUser, restaurantId: string) {
    if (user.role === 'MANAGER') {
      const hasAccess = await this.authorizationService.canAccessRestaurant(user, restaurantId);
      if (!hasAccess) throw new NotFoundException();
    }
  }

  private async assertStaffBelongsToRestaurant(staffId: string, restaurantId: string) {
    const staff = await this.dataExportService.getStaffOrThrow(staffId);
    if (staff.restaurantId !== restaurantId) throw new NotFoundException();
  }

  /** `GET /restaurants/:restaurantId/staff/:staffId/data-export` */
  @Get('data-export')
  @Roles('OWNER', 'MANAGER')
  async exportStaff(
    @Param('restaurantId') restaurantId: string,
    @Param('staffId') staffId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StaffDataExportResponseDto> {
    await this.restaurantsService.getById(restaurantId);
    await this.assertManagerAccessToRestaurant(user, restaurantId);

    const bundle = await this.dataExportService.exportStaff(staffId);
    if (bundle.restaurantId !== restaurantId) throw new NotFoundException();

    return plainToInstance(StaffDataExportResponseDto, bundle, { excludeExtraneousValues: true });
  }

  /** `POST /restaurants/:restaurantId/staff/:staffId/erase` — one-way, irreversible. */
  @Post('erase')
  @HttpCode(HttpStatus.OK)
  @Roles('OWNER')
  @Audit({ action: 'staff.erased', entityType: 'Staff' })
  async eraseStaff(
    @Param('restaurantId') restaurantId: string,
    @Param('staffId') staffId: string,
    @Body() body: EraseSubjectRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.restaurantsService.getById(restaurantId);
    await this.assertStaffBelongsToRestaurant(staffId, restaurantId);

    return this.erasureService.eraseStaff(staffId, { actorUserId: user.userId, reason: body.reason });
  }
}
