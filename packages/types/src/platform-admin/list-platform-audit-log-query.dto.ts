import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * `GET /platform/audit-log` — cross-tenant, platform-admin-only (TDD §13.3's audited-model list
 * plus FDD §4.2's platform-level nullable-companyId rows). `companyId`/`entityType` are optional
 * filters; omitting `companyId` intentionally returns rows across every tenant, which is exactly
 * the point of this endpoint (the one sanctioned cross-tenant reader).
 */
export class ListPlatformAuditLogQueryDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  companyId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  entityType?: string;

  @ApiProperty({ required: false, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}
