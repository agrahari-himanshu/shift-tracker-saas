import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

@Exclude()
export class PlatformCompanyResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  name!: string;

  @Expose()
  @ApiProperty()
  slug!: string;

  @Expose()
  @ApiProperty()
  status!: string;

  @Expose()
  @ApiProperty()
  planStatus!: string;

  @Expose()
  @ApiProperty()
  paymentProvider!: string;

  @Expose()
  @ApiProperty()
  ownerUserId!: string;

  @Expose()
  @ApiProperty()
  ownerEmail!: string;

  @Expose()
  @ApiProperty()
  createdAt!: Date;
}

@Exclude()
export class PaginatedPlatformCompaniesResponseDto {
  @Expose()
  @ApiProperty({ type: [PlatformCompanyResponseDto] })
  items!: PlatformCompanyResponseDto[];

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
