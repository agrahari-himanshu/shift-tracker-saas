import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import type { Request } from 'express';
import { IdentifyStaffRequestDto, StaffIdentifyResponseDto } from '@shift-tracker/types';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { DeviceAuthGuard } from '../devices/guards/device-auth.guard';
import { StaffService } from './staff.service';

interface DeviceAuthenticatedRequest extends Request {
  device: { id: string; restaurantId: string; companyId: string };
}

/**
 * StaffIdentifyController — `POST /staff/identify` (TDD §5/§9, FDD §7.3).
 *
 * A separate controller from `StaffController` (rather than a method on it) for the same
 * reason `RestaurantDevicesController` is split from `DevicesController`: `StaffController`'s
 * class-level guards are the admin-session trio (`JwtAuthGuard`/`TenantGuard`/`RolesGuard`),
 * wrong for a kiosk device request that carries no admin JWT. This controller's only guard is
 * `DeviceAuthGuard` — the same one `TimeLogsController`'s punch endpoints use — which resolves
 * `restaurantId`/`companyId` from the device token and seeds the tenant-context ALS store.
 *
 * The kiosk PIN pad has no staff id yet at this point in the flow (that's the whole reason this
 * endpoint exists — resolve PIN -> staff before a clock-in/out call can target a specific
 * staffId), so the client never supplies `restaurantId` here; it's taken from the verified
 * device token only, exactly like every other device-guarded route in this codebase.
 */
@ApiTags('staff')
@Controller('staff')
export class StaffIdentifyController {
  constructor(
    private readonly staffService: StaffService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /**
   * Rate-limited per `throttle:pin-identify:<restaurantId>` (60s rolling window) — adapted from
   * TDD §12.3's `throttle:pin:<restaurantId>:<staffId>` pattern used by the punch endpoints;
   * there is no `staffId` yet at this point in the flow, so the bucket is scoped to the
   * restaurant alone. This is the endpoint most exposed to PIN brute-forcing since a caller can
   * probe the entire restaurant's PIN space without first knowing any staffId.
   */
  @Post('identify')
  @UseGuards(DeviceAuthGuard)
  async identify(@Body() body: IdentifyStaffRequestDto, @Req() req: DeviceAuthenticatedRequest): Promise<StaffIdentifyResponseDto[]> {
    await this.rateLimiter.assertWithinLimit('pin-identify', req.device.restaurantId, 5, 60);
    const matches = await this.staffService.identifyByPin(req.device.restaurantId, body.pin);
    return matches.map((staff) => plainToInstance(StaffIdentifyResponseDto, staff, { excludeExtraneousValues: true }));
  }
}
