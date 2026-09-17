import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * TDD §9/§13 — response of `POST /devices/redeem`. `deviceToken` IS the intended credential
 * field (the whole point of this endpoint) — but `secretHash`/`currentTokenId` never leave the
 * process as raw fields; the token id (`jti`) only ever travels opaquely inside the signed JWT.
 */
@Exclude()
export class DeviceRedeemResponseDto extends BaseDto {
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
  @ApiProperty()
  restaurantName!: string;

  @Expose()
  @ApiProperty({ description: 'Long-lived, signed device JWT. Store it; it is the only credential issued.' })
  deviceToken!: string;
}
