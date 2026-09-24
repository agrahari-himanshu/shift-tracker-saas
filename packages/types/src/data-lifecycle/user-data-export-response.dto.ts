import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';
import { DataExportAuditLogItemDto } from './staff-data-export-response.dto';

@Exclude()
export class UserDataExportMembershipItemDto extends BaseDto {
  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty()
  role!: string;

  @Expose()
  @ApiProperty()
  createdAt!: Date;
}

@Exclude()
export class UserDataExportRestaurantManagerItemDto extends BaseDto {
  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty()
  createdAt!: Date;
}

/**
 * `GET /users/me/data-export` (self-export only, TDD/FDD §8.2) — scoped to the requesting
 * company: `memberships`/`restaurantManagers`/`auditLogEntries` are all filtered to the caller's
 * current `companyId` (resolved server-side by `TenantGuard`, never a client-supplied company),
 * same fail-closed tenant-scoping rule as every other query in this codebase. Does NOT expose
 * `passwordHash` (a secret, not subject-facing "data held about you").
 */
@Exclude()
export class UserDataExportResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  userId!: string;

  @Expose()
  @ApiProperty()
  email!: string;

  @Expose()
  @ApiProperty({ nullable: true })
  emailVerifiedAt!: Date | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @Type(() => UserDataExportMembershipItemDto)
  @ApiProperty({ type: [UserDataExportMembershipItemDto] })
  memberships!: UserDataExportMembershipItemDto[];

  @Expose()
  @Type(() => UserDataExportRestaurantManagerItemDto)
  @ApiProperty({ type: [UserDataExportRestaurantManagerItemDto] })
  restaurantManagerAssignments!: UserDataExportRestaurantManagerItemDto[];

  @Expose()
  @Type(() => DataExportAuditLogItemDto)
  @ApiProperty({ type: [DataExportAuditLogItemDto] })
  auditLogEntries!: DataExportAuditLogItemDto[];
}
