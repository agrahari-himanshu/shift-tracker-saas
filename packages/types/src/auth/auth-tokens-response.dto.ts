import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';
import { UserResponseDto } from './auth.types';

/**
 * Returned from signup/login/refresh. The refresh token itself is never in this body —
 * it is set as an httpOnly cookie by the controller. Only the access token is exposed here.
 * Includes user and memberships for frontend context sync (TDD §6, frontend TDD §9).
 *
 * Extends BaseDto which enforces @Exclude() at class level, so only @Expose() fields
 * are serialized by ClassSerializerInterceptor.
 */
export class AuthTokensResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  accessToken!: string;

  @Expose()
  @ApiProperty()
  expiresIn!: number;

  @Expose()
  @ApiProperty({ type: Object, nullable: true })
  user?: UserResponseDto | null;

  @Expose()
  @ApiProperty({ type: 'array', nullable: true })
  memberships?: Array<{ id: string; companyId: string; role: string }> | null;
}
