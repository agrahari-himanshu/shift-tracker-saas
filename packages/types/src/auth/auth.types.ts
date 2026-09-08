/**
 * Auth DTO shapes (TDD §5, §6; frontend TDD §9).
 *
 * These are plain TypeScript shapes, not the `class-validator`/`class-transformer`
 * decorated classes that will eventually live in the backend's copy of these
 * files (TDD §13.1/§13.2) — the frontend only needs the structural shape to
 * write zod schemas and type service calls against, per frontend TDD §9.
 */

export interface SignupRequestDto {
  email: string;
  password: string;
  companyName: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface ForgotPasswordRequestDto {
  email: string;
}

export interface ResetPasswordRequestDto {
  token: string;
  newPassword: string;
}

export interface VerifyEmailRequestDto {
  token: string;
}

/** Mirrors TDD §3's `User` model, minus `passwordHash` (never leaves the server, §13.2). */
export interface UserResponseDto {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  isPlatformAdmin: boolean;
  createdAt: string;
}

/**
 * One row of `CompanyMembership`, joined with the role. Widened from OWNER-only
 * (plan §1) to include `MANAGER` for Phase 3's device-management route guard
 * (TDD §9 — `POST /devices/enrollment-codes`/`:id/revoke` are OWNER/MANAGER,
 * mirroring the backend's `RestaurantManager` role, which Phase 2 already
 * introduced server-side).
 */
export interface CompanyMembershipResponseDto {
  id: string;
  companyId: string;
  role: 'OWNER' | 'MANAGER';
}

/**
 * `POST /auth/signup` / `POST /auth/login` / `POST /auth/refresh` response shape.
 * The refresh token itself never appears here — it's set as an httpOnly cookie (TDD §6).
 */
export interface AuthResponseDto {
  accessToken: string;
  user: UserResponseDto;
  memberships: CompanyMembershipResponseDto[];
}
