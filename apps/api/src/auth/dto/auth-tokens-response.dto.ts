import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from './user-response.dto';

/**
 * Backend AuthTokensResponseDto class returned from signup/login/refresh.
 * Uses the backend UserResponseDto which has @Transform decorators for Date serialization.
 * The refresh token itself is never in this body — it is set as an httpOnly cookie by the controller.
 * Only the access token is exposed here. Includes user and memberships for frontend context sync
 * (TDD §6, frontend TDD §9).
 *
 * Uses @Exclude() at class level with @Expose() on individual fields for safe serialization
 * by ClassSerializerInterceptor. Does not extend BaseDto to ensure decorators work properly.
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
  @ApiProperty({ type: UserResponseDto })
  @Type(() => UserResponseDto)
  user!: UserResponseDto;

  @Expose()
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  memberships!: Array<{ id: string; companyId: string; companyName: string; role: string }>;

  @Expose()
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  restaurantAssignments!: Array<{ restaurantId: string; restaurantName: string; companyId: string }>;
}
