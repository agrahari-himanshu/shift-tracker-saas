import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * BILLING_FDD §8's 2026-09-14 revision note ("`POST /billing/cancel` gets audited... with a
 * real `actorUserId`") — response for `POST /billing/cancel`. Exists so `AuditLogInterceptor`'s
 * `entityIdFrom: 'response'` (`apps/api/src/audit-log/audit.decorator.ts`) has a real
 * `Subscription.id` to resolve the audit row's `entityId` from; `BillingController` previously
 * returned `void`, which would leave `resolveEntityId` with nothing to find and silently skip
 * writing the `AuditLog` row (the `if (entityId)` guard in `AuditLogInterceptor.intercept`) even
 * with the decorator present.
 */
@Exclude()
export class CancelSubscriptionResponseDto {
  @Expose()
  @ApiProperty({ description: 'The Subscription row that was canceled.' })
  id!: string;
}
