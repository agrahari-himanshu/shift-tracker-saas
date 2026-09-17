import { PaymentProviderFactory } from './payment-provider.factory';
import { StripeAdapter, RazorpayAdapter } from '@shift-tracker/payment-providers';

describe('PaymentProviderFactory (BILLING_FDD §5/§9, Phase B1)', () => {
  it('resolve("STRIPE") returns the injected StripeAdapter instance', () => {
    const stripeAdapter = {} as StripeAdapter;
    const razorpayAdapter = {} as RazorpayAdapter;
    const factory = new PaymentProviderFactory(stripeAdapter, razorpayAdapter);

    expect(factory.resolve('STRIPE')).toBe(stripeAdapter);
  });

  it('resolve("RAZORPAY") returns the injected RazorpayAdapter instance', () => {
    const stripeAdapter = {} as StripeAdapter;
    const razorpayAdapter = {} as RazorpayAdapter;
    const factory = new PaymentProviderFactory(stripeAdapter, razorpayAdapter);

    expect(factory.resolve('RAZORPAY')).toBe(razorpayAdapter);
  });

  it('resolve() throws (fails closed) rather than silently defaulting for an unrecognized provider value', () => {
    const factory = new PaymentProviderFactory({} as StripeAdapter, {} as RazorpayAdapter);

    expect(() => factory.resolve('SOME_OTHER_PROVIDER' as never)).toThrow();
  });

  it('forCompany() resolves from company.paymentProvider', () => {
    const stripeAdapter = {} as StripeAdapter;
    const razorpayAdapter = {} as RazorpayAdapter;
    const factory = new PaymentProviderFactory(stripeAdapter, razorpayAdapter);

    expect(factory.forCompany({ paymentProvider: 'RAZORPAY' as never })).toBe(razorpayAdapter);
    expect(factory.forCompany({ paymentProvider: 'STRIPE' as never })).toBe(stripeAdapter);
  });
});
