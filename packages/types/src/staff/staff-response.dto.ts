import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

@Exclude()
export class StaffResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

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
  @Transform(({ value }) => (value == null ? null : Number(value)), { toPlainOnly: true })
  @ApiProperty({
    type: 'number',
    nullable: true,
    description: 'Weekly hour cap in hours, e.g. 40.00',
  })
  weeklyHourCap?: number | null;

  @Expose()
  @ApiProperty({ nullable: true, type: 'object' })
  employmentDetails?: Record<string, unknown> | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @ApiProperty()
  updatedAt!: Date;
}
