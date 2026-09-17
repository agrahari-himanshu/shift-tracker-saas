import { Injectable } from '@nestjs/common';
import type { PaymentProvider } from '@prisma/client';
import {
  StripeAdapter,
  RazorpayAdapter,
  PaymentProviderAdapter,
} from '@shift-tracker/payment-providers';

/**
 * BILLING_FDD §5/§9 (Phase B1) — resolves the correct `PaymentProviderAdapter` instance for a
 * given `Company.paymentProvider` value. This is what makes "run multiple providers at once,
 * switch without migrating everyone" actually true: `BillingService` (and any future caller)
 * asks this factory for "the adapter for this company" instead of having a single adapter
 * injected under `PAYMENT_PROVIDER_ADAPTER` (Phase B0's now-superseded single-provider wiring).
 */
@Injectable()
export class PaymentProviderFactory {
  constructor(
    private readonly stripeAdapter: StripeAdapter,
    private readonly razorpayAdapter: RazorpayAdapter
  ) {}

  resolve(paymentProvider: PaymentProvider): PaymentProviderAdapter {
    switch (paymentProvider) {
      case 'STRIPE':
        return this.stripeAdapter;
      case 'RAZORPAY':
        return this.razorpayAdapter;
      default:
        // Fail-closed: an unrecognized provider value must not silently fall back to a default
        // adapter (that would risk acting against the wrong provider for a real company).
        throw new Error(`No PaymentProviderAdapter registered for provider "${paymentProvider}".`);
    }
  }

  forCompany(company: { paymentProvider: PaymentProvider }): PaymentProviderAdapter {
    return this.resolve(company.paymentProvider);
  }
}
