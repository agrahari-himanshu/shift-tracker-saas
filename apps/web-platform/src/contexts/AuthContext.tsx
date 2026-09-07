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

  return { user, setUser, isLoading, setIsLoading };
}

export const [AuthProvider, useAuthContext] = createContainer(useAuthContextValue);
