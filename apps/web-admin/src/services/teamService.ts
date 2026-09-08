/**
 * Team-management service (TDD §6.4–§6.5). OWNER-only invite scope this phase
 * (plan §1) — no `restaurantId`/`MANAGER` role exercised yet.
 */
import type { InviteRequestDto, InviteResponseDto, PaginatedMembersResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const teamService = {
  listMembers: (companyId: string) =>
    httpClient.get<PaginatedMembersResponseDto>(`/companies/${companyId}/members`),

  invite: (companyId: string, body: InviteRequestDto) =>
    httpClient.post<InviteResponseDto>(`/companies/${companyId}/invites`, body),

  revokeMember: (companyId: string, membershipId: string) =>
    httpClient.delete<void>(`/companies/${companyId}/members/${membershipId}`),
};
