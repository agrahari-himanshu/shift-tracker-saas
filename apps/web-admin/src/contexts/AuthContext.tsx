import { useState } from 'react';
import createContainer from 'constate';
import type { AuthMembershipDto, AuthRestaurantAssignmentDto, UserResponseDto } from '@shift-tracker/types';

/**
 * Raw auth context (frontend TDD §4.2) — state only. All login/signup/logout
 * orchestration lives one level up, in the composed `useAuth` hook
 * (`hooks/useAuth.ts`). No WS subscription — auth state changes only in
 * response to this tab's own requests, never a realtime event (§4.2's table
 * has no `AuthContext` row for that reason).
 */
export interface AuthContextInitialValue {
  initialUser?: UserResponseDto | null;
  initialMemberships?: AuthMembershipDto[];
  initialRestaurantAssignments?: AuthRestaurantAssignmentDto[];
}

function useAuthContextValue({
  initialUser = null,
  initialMemberships = [],
  initialRestaurantAssignments = [],
}: AuthContextInitialValue = {}) {
  const [user, setUser] = useState<UserResponseDto | null>(initialUser);
  const [memberships, setMemberships] = useState<AuthMembershipDto[]>(initialMemberships);
  const [restaurantAssignments, setRestaurantAssignments] =
    useState<AuthRestaurantAssignmentDto[]>(initialRestaurantAssignments);
  const [isLoading, setIsLoading] = useState(false);
  // Starts true so route guards (`useRequireRole`) hold off redirecting to
  // /login until the one-time silent-refresh bootstrap (`useAuth().bootstrap`)
  // has had a chance to restore a session from the httpOnly refresh cookie.
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  return {
    user,
    setUser,
    memberships,
    setMemberships,
    restaurantAssignments,
    setRestaurantAssignments,
    isLoading,
    setIsLoading,
    isBootstrapping,
    setIsBootstrapping,
  };
}

export const [AuthProvider, useAuthContext] = createContainer(useAuthContextValue);
