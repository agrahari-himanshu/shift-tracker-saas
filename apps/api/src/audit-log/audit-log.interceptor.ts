import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { concatMap, from } from 'rxjs';
import { AuditLogService } from './audit-log.service';
import { AUDIT_METADATA_KEY, AuditMetadata } from './audit.decorator';

/**
 * TDD §13.3 — registered structurally on every controller whose entities are audited
 * (Company/Restaurant/Staff/Shift/CompanyFeatureFlag/Device/PayrollAdjustmentPolicy/TimeLog/
 * CompanyMembership/RestaurantManager/Invite). Methods without `@Audit(...)` metadata are
 * untouched (e.g. GETs) — this interceptor is a no-op unless the metadata is present, but the
 * metadata itself lives on the controller, not toggled per deployment, so every audited
 * write path defined so far in this phase carries it.
 */
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditLogService: AuditLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.get<AuditMetadata | undefined>(AUDIT_METADATA_KEY, context.getHandler());
    if (!metadata) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    return next.handle().pipe(
      // `concatMap` (not `tap`) so the audit write is awaited BEFORE the response completes —
      // a same-request read (e.g. the audit-log list endpoint, or this suite's own assertions)
      // must never observe a request as "done" before its audit row actually exists.
      concatMap((response: Record<string, unknown> | undefined) =>
        from(
          (async () => {
            const entityId = this.resolveEntityId(metadata, request, response);
            if (entityId) {
              // Platform-admin actions (US-3.3) carry no companyId on the actor's own JWT —
              // the audited company is whichever one this action targeted (the entity itself,
              // when the audited entity IS a Company; otherwise the actor's own tenant context).
              const companyId: string | null =
                user?.companyId ?? (metadata.entityType === 'Company' ? entityId : null) ?? null;

              await this.auditLogService.record({
                companyId,
                restaurantId: (response?.restaurantId as string | undefined) ?? request.params?.restaurantId ?? null,
                actorUserId: user?.userId ?? 'unknown',
                action: metadata.action,
                entityType: metadata.entityType,
                entityId,
                metadata: {
                  params: request.params,
                  body: this.redactBody(request.body),
                },
              });
            }
            return response;
          })(),
        ),
      ),
    );
  }

  private resolveEntityId(
    metadata: AuditMetadata,
    request: { params?: Record<string, string> },
    response: Record<string, unknown> | undefined,
  ): string | undefined {
    if (metadata.entityIdFrom === 'param' && metadata.entityIdParam) {
      return request.params?.[metadata.entityIdParam];
    }
    return (response?.id as string | undefined) ?? request.params?.id;
  }

  private redactBody(body: unknown): unknown {
    if (!body || typeof body !== 'object') return body;
    const clone: Record<string, unknown> = { ...(body as Record<string, unknown>) };
    for (const key of ['password', 'newPassword', 'pin', 'token']) {
      if (key in clone) clone[key] = '[redacted]';
    }
    return clone;
  }
}
