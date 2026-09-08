import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import type { Request } from 'express';
import { StaffCurrentStatusResponseDto } from '@shift-tracker/types';
import { DeviceAuthGuard } from '../devices/guards/device-auth.guard';
import { StaffService } from './staff.service';

interface DeviceAuthenticatedRequest extends Request {
  device: { id: string; restaurantId: string; companyId: string };
}

/**
 * StaffStatusController — `GET /staff/:id/current-status` (TDD §5's API surface table, §9's
 * revision note, product-owner decision 2026-09-08).
 *
 * A separate controller from `StaffIdentifyController`, for the same reason that one is split
 * from `StaffController` (see its own doc comment): a distinct, single-purpose device-guarded
 * top-level route. Guarded by `DeviceAuthGuard` only — the exact same guard the four punch
 * endpoints (`TimeLogsController`) and `POST /staff/identify` already use, so `restaurantId`
 * always comes from the verified device token, never a client-supplied value.
 *
 * This endpoint is read-only, so it deliberately carries no `AuditLogInterceptor`/`@Audit(...)`
 * — TDD §13.3's audited-model list covers writes to `TimeLog`, and this handler never writes
 * one. It exists purely so the kiosk can resync verified state after a punch endpoint's 409
 * `ALREADY_CLOCKED_IN` race, not for polling (TDD §5's note: "the kiosk calls it only in
 * response to a punch call's 409, never on an interval") — there is intentionally no additional
 * rate limit here since it isn't a probing surface like PIN identify/punch (it takes an
 * already-known `staffId`, not PIN input) and TDD §9's revision note doesn't call for one.
 */
@ApiTags('staff')
@Controller('staff')
export class StaffStatusController {
  constructor(private readonly staffService: StaffService) {}

  @Get(':id/current-status')
  @UseGuards(DeviceAuthGuard)
  async currentStatus(@Param('id') id: string, @Req() req: DeviceAuthenticatedRequest): Promise<StaffCurrentStatusResponseDto> {
    const result = await this.staffService.getCurrentStatus(id, req.device.restaurantId);
    return plainToInstance(StaffCurrentStatusResponseDto, result, { excludeExtraneousValues: true });
  }
}
