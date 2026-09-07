import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Returned from signup/login/refresh. The refresh token itself is never in this body —
 * it is set as an httpOnly cookie by the controller. Only the access token is exposed here.
 */
@Exclude()
export class AuthTokensResponseDto {
  @Expose()
  @ApiProperty()
  accessToken!: string;

  @Expose()
  @ApiProperty()
  expiresIn!: number;
}
