import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from './auth.types';

/**
 * Returned from signup/login/refresh. The refresh token itself is never in this body —
 * it is set as an httpOnly cookie by the controller. Only the access token is exposed here.
 * Includes user and memberships for frontend context sync (TDD §6, frontend TDD §9).
 */
@Exclude()
export class AuthTokensResponseDto {
  @Expose()
  @ApiProperty()
  accessToken!: string;

  @Expose()
  @ApiProperty()
  expiresIn!: number;

  @Expose()
  @Type(() => Object)
  @ApiProperty()
  user?: UserResponseDto;

  @Expose()
  @Type(() => Array)
  @ApiProperty()
  memberships?: Array<{ id: string; companyId: string; role: string }>;
}
