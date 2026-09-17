import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from './user-response.dto';

/** One row of `CompanyMembership`, joined with the role — the narrow shape actually
 * returned alongside `user` from signup/login/refresh (not the fuller `MembershipResponseDto`
 * returned by `GET /companies/:id/members`). */
export interface AuthMembershipDto {
  id: string;
  companyId: string;
  companyName: string;
  role: string;
}

/** One row of `RestaurantManager`, joined with the restaurant — returned alongside
 * `memberships` from signup/login/refresh so a Restaurant-Manager-only user (who has no
 * `CompanyMembership` row at all — see `CompaniesService`'s MANAGER-with-restaurantId invite
 * path) still gets enough context for the frontend to know which restaurant(s) they manage. */
export interface AuthRestaurantAssignmentDto {
  restaurantId: string;
  restaurantName: string;
  companyId: string;
}

/**
 * Returned from signup/login/refresh. The refresh token itself is never in this body —
 * it is set as an httpOnly cookie by the controller. Only the access token is exposed here.
 * Includes user and memberships for frontend context sync (TDD §6, frontend TDD §9).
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
  @ApiProperty({ type: Object, nullable: true })
  user?: UserResponseDto | null;

  @Expose()
  @ApiProperty({ type: 'array', nullable: true })
  memberships?: AuthMembershipDto[] | null;

  @Expose()
  @ApiProperty({ type: 'array', nullable: true })
  restaurantAssignments?: AuthRestaurantAssignmentDto[] | null;
}
