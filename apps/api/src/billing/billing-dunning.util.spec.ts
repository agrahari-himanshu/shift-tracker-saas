import { computeDunningStatus } from './billing-dunning.util';

/**
 * BILLING_FDD §8/§13's literal `Subscription.status` -> `DunningStatus` map. Table-driven per
 * this project's QA convention (`payroll-adjustment.calculator.spec.ts`) — every member of the
 * 4-value `SubscriptionStatus` enum gets its own row, plus the default/unknown case this
 * function's `switch` falls through to.
 */
describe('computeDunningStatus (BILLING_FDD §8/§13)', () => {
  it.each([
    ['TRIALING', 'TRIALING'],
    ['ACTIVE', 'NONE'],
    ['PAST_DUE', 'PAST_DUE'],
    ['CANCELED', 'CANCELED'],
  ] as const)('status=%s -> %s', (status, expected) => {
    expect(computeDunningStatus({ status })).toBe(expected);
  });

  it('falls through to NONE for a value outside the known SubscriptionStatus enum (defensive default, never throws)', () => {
    expect(computeDunningStatus({ status: 'SOMETHING_UNEXPECTED' as never })).toBe('NONE');
  });
});
