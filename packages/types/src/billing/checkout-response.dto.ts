import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * BILLING_FDD §10 — `POST /billing/checkout` returns a hosted-checkout redirect URL
 * (Stripe Checkout / Razorpay's equivalent), never a card form — this is what keeps PCI scope
 * minimal (§10, §11). The frontend redirects the browser to `checkoutUrl`; no further API call
 * is needed to complete the flow, since the provider's own webhook (§6) confirms the result.
 */
@Exclude()
export class CheckoutResponseDto {
  @Expose()
  @ApiProperty()
  checkoutUrl!: string;
}
