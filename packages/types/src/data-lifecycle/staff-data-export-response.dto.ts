import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * FDD §8.2 (2026-09-24 GDPR/CCPA revision) — per-subject data export. Every item DTO here is a
 * thin, export-specific projection (not the full `*ResponseDto` used elsewhere) so the export
 * bundle carries exactly the fields that are "data held about the subject", nothing more,
 * nothing computed for a different purpose.
 */
@Exclude()
export class StaffDataExportShiftItemDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty()
  startTime!: Date;

  @Expose()
  @ApiProperty()
  endTime!: Date;

  @Expose()
  @ApiProperty()
  source!: string;

  @Expose()
  @ApiProperty({ nullable: true })
  publishedAt!: Date | null;
}

@Exclude()
export class StaffDataExportBreakItemDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  breakStartAt!: Date;

  @Expose()
  @ApiProperty({ nullable: true })
  breakEndAt!: Date | null;
}

@Exclude()
export class StaffDataExportTimeLogItemDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty()
  clockInAt!: Date;

  @Expose()
  @ApiProperty({ nullable: true })
  clockOutAt!: Date | null;

  @Expose()
  @Type(() => StaffDataExportBreakItemDto)
  @ApiProperty({ type: [StaffDataExportBreakItemDto] })
  breaks!: StaffDataExportBreakItemDto[];

  @Expose()
  @ApiProperty({ nullable: true })
  breakMinutes!: number | null;

  @Expose()
  @ApiProperty({ nullable: true })
  paidMinutes!: number | null;
}

@Exclude()
export class DataExportAuditLogItemDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  action!: string;

  @Expose()
  @ApiProperty()
  entityType!: string;

  @Expose()
  @ApiProperty()
  entityId!: string;

  @Expose()
  @ApiProperty()
  createdAt!: Date;
}

/**
 * `GET /restaurants/:restaurantId/staff/:staffId/data-export` — TDD/FDD §8.2. Deliberately does
 * NOT expose `pinHash` (a secret, not "data about the subject" in the export sense any more
 * than a User's `passwordHash` would be) or `adjustmentPolicySnapshot` (payroll config, not
 * subject PII).
 */
@Exclude()
export class StaffDataExportResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  staffId!: string;

  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty()
  name!: string;

  @Expose()
  @ApiProperty({ nullable: true, type: 'object' })
  employmentDetails!: Record<string, unknown> | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @Type(() => StaffDataExportShiftItemDto)
  @ApiProperty({ type: [StaffDataExportShiftItemDto] })
  shifts!: StaffDataExportShiftItemDto[];

  @Expose()
  @Type(() => StaffDataExportTimeLogItemDto)
  @ApiProperty({ type: [StaffDataExportTimeLogItemDto] })
  timeLogs!: StaffDataExportTimeLogItemDto[];

  @Expose()
  @Type(() => DataExportAuditLogItemDto)
  @ApiProperty({ type: [DataExportAuditLogItemDto] })
  auditLogEntries!: DataExportAuditLogItemDto[];
}
