import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

@Exclude()
export class AuditLogEntryResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty({ nullable: true })
  companyId!: string | null;

  @Expose()
  @ApiProperty({ nullable: true })
  restaurantId!: string | null;

  @Expose()
  @ApiProperty()
  actorUserId!: string;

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
  @ApiProperty({ nullable: true, type: Object })
  metadata!: Record<string, unknown> | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;
}

@Exclude()
export class PaginatedAuditLogResponseDto {
  @Expose()
  @ApiProperty({ type: [AuditLogEntryResponseDto] })
  items!: AuditLogEntryResponseDto[];

  @Expose()
  @ApiProperty()
  total!: number;

  @Expose()
  @ApiProperty()
  page!: number;

  @Expose()
  @ApiProperty()
  pageSize!: number;
}
