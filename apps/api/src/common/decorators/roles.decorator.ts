import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * FDD §7.4's fixed role set. A guard never inlines the comparison — `RolesGuard` always
 * delegates to `AuthorizationService` (see auth/authorization.service.ts).
 */
export const Roles = (...roles: Array<'OWNER' | 'MANAGER' | 'PLATFORM_ADMIN'>) => SetMetadata(ROLES_KEY, roles);
