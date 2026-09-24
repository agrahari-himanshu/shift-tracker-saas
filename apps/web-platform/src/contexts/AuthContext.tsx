import { useState } from 'react';
import createContainer from 'constate';
import type { UserResponseDto } from '@shift-tracker/types';

export interface AuthContextInitialValue {
  initialUser?: UserResponseDto | null;
}

/**
 * Raw auth context (frontend TDD §4.2) — state only, `web-platform`'s own copy
 * (never shared with `web-admin`, FDD §9.1's app boundary). `initialUser` exists
 * only so tests can seed state synchronously instead of racing an effect.
 */
function useAuthContextValue({ initialUser = null }: AuthContextInitialValue = {}) {
  const [user, setUser] = useState<UserResponseDto | null>(initialUser);
  const [isLoading, setIsLoading] = useState(false);
  // TDD §6.8 — held transiently between `POST /auth/login` returning
  // `mfaRequired: true` and the follow-up `POST /auth/mfa/challenge`.
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);

  return { user, setUser, isLoading, setIsLoading, mfaChallengeToken, setMfaChallengeToken };
}

export const [AuthProvider, useAuthContext] = createContainer(useAuthContextValue);
