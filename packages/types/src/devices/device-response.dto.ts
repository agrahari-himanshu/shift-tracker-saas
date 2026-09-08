import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * TDD §13 — response for `POST /devices/:id/revoke`. `secretHash` and `currentTokenId` are
 * never exposed (credential-adjacent fields, same default-deny rule as `User.passwordHash`).
 */
@Exclude()
export class DeviceResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty({ nullable: true })
  revokedAt!: Date | null;

  @Expose()
  @ApiProperty({ nullable: true })
  lastSeenAt!: Date | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @ApiProperty()
  updatedAt!: Date;
}
