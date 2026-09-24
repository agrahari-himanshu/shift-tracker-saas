import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { EraseSubjectRequestDto, UserDataExportResponseDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { DataExportService } from './data-export.service';
import { DataErasureService } from './data-erasure.service';

/**
 * FDD/TDD §8.2 (2026-09-24 GDPR/CCPA revision) — self-only `User` export/erasure. Deliberately
 * has no `@Roles(...)` — any authenticated user (OWNER or MANAGER) may export/erase their own
 * account; `RolesGuard` is a no-op with no metadata (see its own doc comment), and `TenantGuard`
 * still resolves `companyId` so both operations stay scoped to the caller's current company,
 * never cross-tenant.
 *
 * `User` is not on TDD §13.3's fixed audited-model list (Company/Restaurant/Staff/Shift/
 * CompanyFeatureFlag/Device/PayrollAdjustmentPolicy/TimeLog/CompanyMembership/
 * RestaurantManager/Invite), so `AuditLogInterceptor`'s `@Audit(...)` decorator mechanism
 * (whose `entityType` union is fixed to that list) isn't used here — `DataErasureService`
 * writes the `user.erased` row directly via `AuditLogService`, the same direct-call pattern
 * `AbandonedShiftHandler` already uses for writes with no `@Audit`-decorated controller method
 * backing them.
 */
@ApiTags('data-lifecycle')
@ApiBearerAuth('access-token')
@Controller('users/me')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class UserDataLifecycleController {
  constructor(
    private readonly dataExportService: DataExportService,
    private readonly erasureService: DataErasureService,
  ) {}

  /** `GET /users/me/data-export` */
  @Get('data-export')
  async exportSelf(@CurrentUser() user: AuthenticatedUser): Promise<UserDataExportResponseDto> {
    if (!user.companyId) throw new BadRequestException('No active company context');
    const bundle = await this.dataExportService.exportUser(user.userId, user.companyId);
    return plainToInstance(UserDataExportResponseDto, bundle, { excludeExtraneousValues: true });
  }

  /** `POST /users/me/erase` — one-way, irreversible; rejected (409) while still owning a company. */
  @Post('erase')
  @HttpCode(HttpStatus.OK)
  async eraseSelf(@Body() body: EraseSubjectRequestDto, @CurrentUser() user: AuthenticatedUser) {
    if (!user.companyId) throw new BadRequestException('No active company context');
    const result = await this.erasureService.eraseUser(user.userId, {
      actorUserId: user.userId,
      reason: body.reason,
      companyId: user.companyId,
    });
    return result;
  }
}
