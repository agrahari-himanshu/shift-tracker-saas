/**
 * MFA service (TDD §6.8) — the only place `httpClient` is called for the
 * `POST /auth/mfa/enroll|verify|disable` endpoints. Mirrors `web-admin`'s copy
 * verbatim (FDD §9.1's app boundary means this can't be shared code, only a
 * shared shape). `POST /auth/mfa/challenge` lives in `authService` instead.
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
