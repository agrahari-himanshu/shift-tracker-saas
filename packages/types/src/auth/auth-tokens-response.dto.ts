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
 * Returned from signup/login/refresh/mfa-challenge. The refresh token itself is never in this
 * body — it is set as an httpOnly cookie by the controller. Only the access token is exposed
 * here. Includes user and memberships for frontend context sync (TDD §6, frontend TDD §9).
 *
 * TDD §6.8 (MFA) — `POST /auth/login` returns this same DTO shape for both outcomes rather than
 * a separate response type, so `packages/api-client`'s generated client has one login response
 * shape to model: when `mfaRequired` is `true`, `accessToken`/`expiresIn`/`user`/`memberships`/
 * `restaurantAssignments` are all absent and no refresh-token cookie is set — the caller must
 * submit `mfaChallengeToken` (short-lived) + a TOTP/recovery code to `POST /auth/mfa/challenge`,
 * which returns this same DTO with `mfaRequired` absent/false and the full token/session fields
 * populated, exactly like an ordinary login/refresh response.
 *
 * Uses @Exclude() at class level with @Expose() on individual fields for safe serialization
 * by ClassSerializerInterceptor. Does not extend BaseDto to ensure decorators work properly.
 */
@Exclude()
export class AuthTokensResponseDto {
  @Expose()
  @ApiProperty({ required: false, description: 'Absent when mfaRequired is true.' })
  accessToken?: string;

  @Expose()
  @ApiProperty({ required: false, description: 'Absent when mfaRequired is true.' })
  expiresIn?: number;

  @Expose()
  @ApiProperty({ type: Object, nullable: true, required: false })
  user?: UserResponseDto | null;

  @Expose()
  @ApiProperty({ type: 'array', nullable: true, required: false })
  memberships?: AuthMembershipDto[] | null;

  @Expose()
  @ApiProperty({ type: 'array', nullable: true, required: false })
  restaurantAssignments?: AuthRestaurantAssignmentDto[] | null;

  @Expose()
  @ApiProperty({
    required: false,
    description:
      'True when this response carries a short-lived MFA challenge token instead of session tokens (TDD §6.8). Absent/false for an ordinary login/refresh/challenge-completion response.',
  })
  mfaRequired?: boolean;

  @Expose()
  @ApiProperty({
    required: false,
    description:
      'Present only when mfaRequired is true. Submit to POST /auth/mfa/challenge with a TOTP or recovery code to complete login.',
  })
  mfaChallengeToken?: string;
}
