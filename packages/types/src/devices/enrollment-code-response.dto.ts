import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * TDD §13 — default-deny response DTO. Never extends beyond what a manager's screen needs to
 * relay the code to a staff member at the kiosk.
 */
@Exclude()
export class EnrollmentCodeResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty({ description: '6-digit single-use code, valid for 10 minutes.' })
  code!: string;

  @Expose()
  @ApiProperty()
  expiresAt!: Date;

  @Expose()
  @ApiProperty()
  createdAt!: Date;
}
