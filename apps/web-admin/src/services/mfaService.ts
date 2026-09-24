/**
 * MFA service (TDD §6.8) — the only place `httpClient` is called for the
 * `POST /auth/mfa/enroll|verify|disable` endpoints. `POST /auth/mfa/challenge`
 * lives in `authService` instead (see its doc comment) since it's the second
 * step of login, not an account-settings action.
 */
import type {
  DisableMfaRequestDto,
  EnrollMfaResponseDto,
  MfaStatusResponseDto,
  VerifyMfaRequestDto,
  VerifyMfaResponseDto,
} from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const mfaService = {
  getStatus: () => httpClient.get<MfaStatusResponseDto>('/auth/mfa/status'),

  enroll: () => httpClient.post<EnrollMfaResponseDto>('/auth/mfa/enroll'),

  verify: (body: VerifyMfaRequestDto) => httpClient.post<VerifyMfaResponseDto>('/auth/mfa/verify', body),

  disable: (body: DisableMfaRequestDto) => httpClient.post<{ status: string }>('/auth/mfa/disable', body),
};
