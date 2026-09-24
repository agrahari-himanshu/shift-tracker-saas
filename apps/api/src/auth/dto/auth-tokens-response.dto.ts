import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from './user-response.dto';

/**
 * Backend AuthTokensResponseDto class returned from signup/login/refresh/mfa-challenge.
 * Uses the backend UserResponseDto which has @Transform decorators for Date serialization.
 * The refresh token itself is never in this body — it is set as an httpOnly cookie by the controller.
 * Only the access token is exposed here. Includes user and memberships for frontend context sync
 * (TDD §6, frontend TDD §9).
 *
 * TDD §6.8 (MFA) — mirrors `@shift-tracker/types`' `AuthTokensResponseDto` shape exactly (the
 * OpenAPI-generated `packages/api-client` is built from this runtime DTO, so the two must never
 * drift): `POST /auth/login` returns this same DTO for both outcomes. When `mfaRequired` is
 * `true`, every session field (`accessToken`/`expiresIn`/`user`/`memberships`/
 * `restaurantAssignments`) is absent and no refresh-token cookie is set — the caller submits
 * `mfaChallengeToken` + a TOTP/recovery code to `POST /auth/mfa/challenge`, which returns this
 * same DTO fully populated, exactly like an ordinary login/refresh response.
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
  @ApiProperty({ type: UserResponseDto, required: false })
  @Type(() => UserResponseDto)
  user?: UserResponseDto;

  @Expose()
  @ApiProperty({ type: 'array', items: { type: 'object' }, required: false })
  memberships?: Array<{ id: string; companyId: string; companyName: string; role: string }>;

  @Expose()
  @ApiProperty({ type: 'array', items: { type: 'object' }, required: false })
  restaurantAssignments?: Array<{ restaurantId: string; restaurantName: string; companyId: string }>;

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
