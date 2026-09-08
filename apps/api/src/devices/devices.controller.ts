import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import type { Request } from 'express';
import {
  GenerateEnrollmentCodeRequestDto,
  RedeemEnrollmentCodeRequestDto,
  EnrollmentCodeResponseDto,
  DeviceRedeemResponseDto,
  DeviceResponseDto,
} from '@shift-tracker/types';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { RequiresFeature } from '../feature-flags/requires-feature.decorator';
import { FeatureFlagGuard } from '../feature-flags/feature-flag.guard';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { AuthorizationService } from '../auth/authorization.service';
import { DevicesService } from './devices.service';

/**
 * DevicesController — TDD §9 (Device Trust & Kiosk Flow), implements FDD §7.3.
 *
 * `POST /devices/redeem` is deliberately its own, unguarded route — it's the one
 * unauthenticated write this system allows on `Device` (FDD §7.3 step 2), so it carries none
 * of `JwtAuthGuard`/`TenantGuard`/`RolesGuard`/`AuditLogInterceptor`'s controller-level
 * `@UseGuards`/`@UseInterceptors` (Nest applies those per-route via decorators here, not via a
 * blanket `@UseGuards` on the class, precisely so this one route can opt out structurally
 * rather than needing an inline bypass).
 *
 * `AuditLogInterceptor` IS wired at the class level (TDD §13.3 — structural, not opt-in per
 * method) even though one route is unauthenticated: the interceptor itself is a no-op unless
 * a handler carries `@Audit(...)` metadata, so it costs nothing on `redeem`'s hot path when
 * that call fails validation, and still fires for the two mutations that must be audited
 * (`Device` creation via redemption, `Device` revocation) without needing a second opt-in.
 */
@ApiTags('devices')
@Controller('devices')
@UseInterceptors(AuditLogInterceptor)
export class DevicesController {
  constructor(
    private readonly devicesService: DevicesService,
    private readonly rateLimiter: RateLimiterService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  /**
   * Helper to verify MANAGER users have access to a specific restaurant (mirrors
   * `RestaurantsController`/`StaffController`'s identical helper — TDD §5 line 493). For OWNER
   * users this is a no-op (they can access all restaurants in their company); a MANAGER without
   * a `RestaurantManager` row for this restaurant gets 404, never 403 (disclosure rule). A
   * same-company MANAGER role check via `@Roles`/`RolesGuard` alone is NOT restaurant-scoped —
   * this is what closes the gap where a MANAGER on Restaurant A could otherwise mint codes for
   * or revoke devices belonging to Restaurant B in the same company.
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
   * POST /devices/enrollment-codes — TDD §9 step 1. OWNER/MANAGER, tenant-scoped, gated on
   * `DEVICE_AUTH_TOKENS` (FDD §5/§7.3: "whether a company can turn this on at all is itself
   * feature-flag gated"). Rate-limited per restaurant (TDD §12's `throttle:enroll:<restaurantId>`
   * key) so generating codes can't be spammed for one restaurant. A MANAGER must actually be
   * assigned to `body.restaurantId` (not merely same-company) — see
   * `assertManagerAccessToRestaurant`.
   */
  @Post('enrollment-codes')
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, TenantGuard, RolesGuard, FeatureFlagGuard)
  @Roles('OWNER', 'MANAGER')
  @RequiresFeature('DEVICE_AUTH_TOKENS')
  async generateEnrollmentCode(
    @Body() body: GenerateEnrollmentCodeRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EnrollmentCodeResponseDto> {
    await this.assertManagerAccessToRestaurant(user, body.restaurantId);

    // TDD §12: `throttle:enroll:<restaurantId>`, rolling 60s window. The TDD fixes the key
    // pattern/window but not a specific numeric limit — 5/60s is this implementation's
    // documented default (flagged in the final report as a product-owner-confirmable choice).
    await this.rateLimiter.assertWithinLimit('enroll', body.restaurantId, 5, 60);

    const code = await this.devicesService.generateEnrollmentCode(user.companyId!, body.restaurantId);
    return plainToInstance(EnrollmentCodeResponseDto, code, { excludeExtraneousValues: true });
  }

  /**
   * POST /devices/redeem — TDD §9 step 2 (FDD §7.3). UNAUTHENTICATED: no `JwtAuthGuard`/
   * `TenantGuard` — the kiosk has no session yet. `DEVICE_AUTH_TOKENS` is checked inside
   * `DevicesService.redeemEnrollmentCode` itself (via `FeatureFlagService`, never inlined)
   * once the code resolves which company this is, since no company context exists before
   * that point for a `@RequiresFeature` guard to check against.
   *
   * TDD §8.3/§12 explicitly calls this out as "the one unauthenticated write on Device" and
   * requires it be rate-limited — an unauthenticated write is exactly the shape of endpoint a
   * brute-force actor targets, since there's no account/session to lock out first. There is no
   * company/account identity available yet (that's the whole point of this bootstrap), so the
   * only meaningful scope is the caller's IP address. Limit/window (5 attempts / 60s per IP) is
   * this implementation's documented default, following the same `throttle:<name>:<scope>`
   * pattern as `enroll`/`login`/`invite` — flagged in the final report as a
   * product-owner-confirmable choice, not a TDD-fixed number.
   */
  @Post('redeem')
  @HttpCode(HttpStatus.CREATED)
  @Audit({ action: 'device.created', entityType: 'Device' })
  async redeem(
    @Body() body: RedeemEnrollmentCodeRequestDto,
    @Req() req: Request,
  ): Promise<DeviceRedeemResponseDto> {
    await this.rateLimiter.assertWithinLimit('device-redeem', req.ip ?? 'unknown', 5, 60);

    const result = await this.devicesService.redeemEnrollmentCode(body.code);
    return plainToInstance(DeviceRedeemResponseDto, result, { excludeExtraneousValues: true });
  }

  /**
   * POST /devices/:id/revoke — TDD §9/FDD §7.3 step 4's revoke path (the "Access is symmetric"
   * invariant — enrollment has a grant path, so revocation needs an equally direct one).
   * OWNER/MANAGER, tenant-scoped; 404s (never 403) for a device belonging to another company —
   * and, per `assertManagerAccessToRestaurant`, also 404s for a MANAGER who is same-company but
   * not assigned to the device's own restaurant.
   */
  @Post(':id/revoke')
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
  @Roles('OWNER', 'MANAGER')
  @Audit({ action: 'device.revoked', entityType: 'Device' })
  async revoke(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<DeviceResponseDto> {
    // Resolve the device (and, crucially, its restaurantId) under the caller's own tenant
    // scope BEFORE deciding whether a MANAGER may act on it — a cross-company id 404s here,
    // same as before; a same-company-but-wrong-restaurant MANAGER 404s just below.
    const existing = await this.devicesService.getById(user.companyId!, id);
    await this.assertManagerAccessToRestaurant(user, existing.restaurantId);

    const device = await this.devicesService.revokeDevice(user.companyId!, id);
    return plainToInstance(DeviceResponseDto, device, { excludeExtraneousValues: true });
  }
}
