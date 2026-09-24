import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsISO8601, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';

/**
 * TDD §8.3 revision note (2026-09-24, "break-time correction") — one element of
 * `CorrectTimeLogRequestDto.breaks`. `breakEndAt` is optional so a correction can leave a break
 * open (matching the shape a live, in-progress `Break` row already has), but `breakStartAt` is
 * always required — an entry with neither field would be meaningless.
 */
export class BreakCorrectionDto {
  @IsISO8601()
  @ApiProperty()
  breakStartAt!: string;

  @IsOptional()
  @IsISO8601()
  @ApiProperty({ required: false })
  breakEndAt?: string;
}

/**
 * TDD §8.3 — `PATCH /timelogs/:id/correct`. `clockInAt`/`clockOutAt`/`breaks` as originally
 * recorded are never overwritten silently — `reason` is required, and the pre-correction row
 * (including its prior `Break` rows) is captured into the `AuditLog` entry by
 * `AuditLogInterceptor` (not by this DTO), so the original values stay recoverable via
 * `GET /timelogs/:id/history`. All three of `clockInAt`/`clockOutAt`/`breaks` are optional (a
 * correction may touch only one of them); at least one must be supplied, which
 * `TimeLogsService.correct` validates (not expressible via class-validator decorators alone
 * without a custom validator, so it's a service-level check).
 *
 * *Revision note (2026-09-24): "Multiple breaks per shift" (C4) had left this endpoint
 * `clockInAt`/`clockOutAt`-only as a safe interim, pending a decision on how to represent break
 * edits against the new `Break` child-entity shape. Product-owner resolved it: `breaks`, when
 * supplied, is a **full replacement** of the `TimeLog`'s `Break` rows (existing rows deleted and
 * replaced with the supplied set, inside the same transaction as the recomputation) — not a
 * per-`Break`-id patch, matching how `clockInAt`/`clockOutAt` already work on this endpoint (the
 * corrected value replaces the prior one, the caller isn't diffing fields). See TDD §8.3's
 * 2026-09-24 revision note for the full reasoning.*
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
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BreakCorrectionDto)
  @ApiProperty({ required: false, type: [BreakCorrectionDto] })
  breaks?: BreakCorrectionDto[];

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: 'Staff forgot to clock out; confirmed with manager verbally.' })
  reason!: string;
}
