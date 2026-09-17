import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

/**
 * BILLING_FDD §7 — request body for `POST /billing/cancel`. `atPeriodEnd=true` is the normal
 * "cancel, keep access through the period already paid for" path (BILLING_FDD §7's
 * Cancellation line); `atPeriodEnd=false` is left to `BillingService.cancelSubscription` /
 * the provider adapter to interpret (immediate cancellation), not decided here.
 *
 * Tenant identity (`companyId`) is never in this body — resolved server-side from
 * `TenantGuard`, never from client input.
 */
export class CancelSubscriptionRequestDto {
  @IsBoolean()
  @ApiProperty({ example: true })
  atPeriodEnd!: boolean;
}
