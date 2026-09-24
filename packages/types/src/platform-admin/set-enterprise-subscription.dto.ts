import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { IsNumberString } from 'class-validator';

/**
 * BILLING_FDD §2/§14 (2026-09-24 revision, product decision C6) — request body for
 * `POST /platform/companies/:id/enterprise-subscription`. Platform-Admin-only, manually-managed
 * `ENTERPRISE` `Subscription` with no live `PaymentProviderAdapter`/webhook link (§2's revision
 * note) — this is why the body carries only the negotiated price, never a provider/checkout
 * field: there is no provider object to create.
 *
 * No `currency` field: the negotiated amount is denominated in the `ENTERPRISE` catalog `Plan`'s
 * already-configured `currency` (BILLING_FDD §3) — a genuinely different currency per negotiated
 * deal is its own feature, not decided here, so this endpoint doesn't pretend to accept one.
 *
 * Tenant identity (`companyId`) is never in this body — it's the `:id` route param, same
 * convention as `UpdatePaymentProviderDto`.
 */
export class SetEnterpriseSubscriptionRequestDto {
  /** Decimal string (e.g. "499.00"), same `Decimal`-as-string convention as every other money field crossing this API. */
  @IsNumberString()
  @ApiProperty({ example: '499.00', description: 'Negotiated price for this company, as a decimal string.' })
  negotiatedPriceAmount!: string;
}

/**
 * Response for `POST /platform/companies/:id/enterprise-subscription` — deliberately a narrow,
 * dedicated shape (not the full `Subscription` row) rather than reusing `SubscriptionResponseDto`
 * (BILLING_FDD §9/§10's shape, built for the Company Owner's own self-service view, not a
 * platform-admin write response). `id` is required so `AuditLogInterceptor`'s
 * `entityIdFrom: 'response'` (BILLING_FDD §8's precedent) has a real `Subscription.id` to key the
 * `AuditLog` row's `entityId` off of.
 */
@Exclude()
export class EnterpriseSubscriptionResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty({ enum: ['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED'] })
  status!: string;

  @Expose()
  @ApiProperty({ description: 'The negotiated price, as a decimal string.' })
  negotiatedPriceAmount!: string;

  @Expose()
  @ApiProperty()
  currency!: string;
}
