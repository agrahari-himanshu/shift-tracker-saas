/**
 * Company & team-management DTO shapes (TDD §3 `Company`/`CompanyMembership`/`Invite`,
 * §5 API surface, §6.4–§6.5 invite/revoke flow). Plan-narrowed to OWNER-only invites
 * for this phase (plan §1) — no `restaurantId`/`MANAGER` fields exercised yet.
 */

export type CompanyStatus = 'ACTIVE' | 'SUSPENDED';

export interface CompanyResponseDto {
  id: string;
  name: string;
  slug: string;
  status: CompanyStatus;
  createdAt: string;
}

export interface UpdateCompanyRequestDto {
  name: string;
}

/** One row rendered by `TeamMemberRow` — a co-owner's membership on the current company. */
export interface TeamMemberResponseDto {
  id: string;
  userId: string;
  email: string;
  role: 'OWNER';
  createdAt: string;
}

/** `POST /companies/:id/invites` body — OWNER-only this phase (plan §1). */
export interface InviteRequestDto {
  invitedEmail: string;
  role: 'OWNER';
}

export interface InviteResponseDto {
  id: string;
  companyId: string;
  invitedEmail: string;
  role: 'OWNER' | 'MANAGER';
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface AcceptInviteRequestDto {
  /** Only required when the invited email has no existing User (TDD §6.4). */
  password?: string;
}
