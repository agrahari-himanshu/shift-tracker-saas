import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { tenantContextStorage } from './tenant-context';

/**
 * Establishes the AsyncLocalStorage store for the lifetime of one HTTP request, at the
 * Express-middleware layer — the layer that reliably propagates through Nest's guard/
 * interceptor pipeline (see `setTenantContext`'s doc comment for why a Guard alone can't do
 * this reliably). `TenantGuard` fills in `companyId`/`userId`/`role` on this same store once
 * it resolves them from the JWT; platform-admin/unauthenticated routes simply leave it empty.
 */
@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  use(_req: Request, _res: Response, next: NextFunction) {
    tenantContextStorage.run({}, () => next());
  }
}
