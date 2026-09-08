import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * TDD §8.3 — `PATCH /timelogs/:id/correct`. `clockInAt`/`clockOutAt`/`breakStartAt`/
 * `breakEndAt` as originally recorded are never overwritten silently — `reason` is required,
 * and the pre-correction row is captured into the `AuditLog` entry by `AuditLogInterceptor`
 * (not by this DTO), so the original values stay recoverable via `GET /timelogs/:id/history`.
 * All time fields are optional (a correction may touch only one of them); at least one must be
 * supplied, which `TimeLogsService.correct` validates (not expressible via class-validator
 * decorators alone without a custom validator, so it's a service-level check).
 */
export class CorrectTimeLogRequestDto {
  @IsOptional()
  @IsISO8601()
  @ApiProperty({ required: false })
  clockInAt?: string;

  @IsOptional()
  @IsISO8601()
  @ApiProperty({ required: false, nullable: true })
  clockOutAt?: string | null;

  @IsOptional()
  @IsISO8601()
  @ApiProperty({ required: false, nullable: true })
  breakStartAt?: string | null;

  @IsOptional()
  @IsISO8601()
  @ApiProperty({ required: false, nullable: true })
  breakEndAt?: string | null;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: 'Staff forgot to clock out; confirmed with manager verbally.' })
  reason!: string;
}
