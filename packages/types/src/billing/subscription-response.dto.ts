import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * A single usage-vs-limit pair (BILLING_FDD §3's `Plan.maxRestaurants`/`maxStaffPerRestaurant`,
 * §9's usage display). `limit: null` means unlimited (the Prisma field is nullable for exactly
 * that reason) — never collapsed to a sentinel number.
 */
@Exclude()
export class PlanUsageLimitDto {
  @Expose()
  @ApiProperty({ description: 'Current count of this resource for the company.' })
  used!: number;

  @Expose()
  @ApiProperty({ nullable: true, description: 'Plan cap; null means unlimited.' })
  limit!: number | null;
}

/**
 * BILLING_FDD §9/§10 — usage vs. limits for the Billing settings screen. Limit values are
 * read directly off the company's current `Subscription.plan` (`maxRestaurants`/
 * `maxStaffPerRestaurant` — the same fields `BillingPlanContextResolver`/`getActivePlanContext`
 * expose for feature-flag purposes, BILLING_FDD §8) rather than re-deriving plan-limit
 * semantics here; `restaurants.used`/`staff.used` are plain row counts against the same
 * tenant-scoped models every other module counts against — no new limit mechanism invented.
 *
 * `staff.limit` reflects `Plan.maxStaffPerRestaurant`, a **per-restaurant** cap (BILLING_FDD
 * §3) — `staff.used` is the company-wide total across all restaurants, so this pair is an
 * informational display ("N staff total, capped at M per restaurant"), not a single
 * used-vs-limit ratio. Callers must not read it as "used <= limit" the way `restaurants` is.
 */
@Exclude()
export class PlanUsageDto {
  @Expose()
  @Type(() => PlanUsageLimitDto)
  @ApiProperty({ type: PlanUsageLimitDto })
  restaurants!: PlanUsageLimitDto;

  @Expose()
  @Type(() => PlanUsageLimitDto)
  @ApiProperty({ type: PlanUsageLimitDto })
  staff!: PlanUsageLimitDto;
}

/**
 * BILLING_FDD §9/§10 — response for `GET /billing/subscription`. Reflects the company's most
 * recent `Subscription` row verbatim (BILLING_FDD §4) — including a `CANCELED` status against
 * its last-paid `Plan`, since the row is never rewritten to a synthetic FREE plan on lapse
 * (BILLING_FDD §8, `billing-event.processor.ts`'s `SUBSCRIPTION_CANCELED` handling); "one real
 * value per record, never hidden" (FDD §1/§6) applies to this read the same as anywhere else.
 */
@Exclude()
export class SubscriptionResponseDto {
  @Expose()
  @ApiProperty()
  planKey!: string;

  @Expose()
  @ApiProperty()
  planName!: string;

  @Expose()
  @ApiProperty({ enum: ['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED'] })
  status!: string;

  @Expose()
  @ApiProperty()
  currentPeriodStart!: Date;

  @Expose()
  @ApiProperty()
  currentPeriodEnd!: Date;

  @Expose()
  @ApiProperty({ nullable: true })
  trialEndsAt!: Date | null;

  @Expose()
  @ApiProperty()
  cancelAtPeriodEnd!: boolean;

  /**
   * BILLING_FDD §8 / Phase B4 ("dunning-status visibility (read-only banners)") — a derived,
   * read-only view of `status` for the Billing settings screen banner. Computed by
   * `BillingService.getDunningStatus`/`computeDunningStatus` (`apps/api/src/billing/
   * billing-dunning.util.ts`), never re-derived ad hoc here or on the frontend. Only the
   * vocabulary §8 itself defines (`Subscription.status`, normalized so `ACTIVE` reads as `NONE`)
   * — §8 does not define a richer "past-due vs. final-notice" distinction or any day-count
   * threshold, so none is invented here; see that util's doc comment for the full rationale.
   */
  @Expose()
  @ApiProperty({ enum: ['NONE', 'TRIALING', 'PAST_DUE', 'CANCELED'] })
  dunningStatus!: string;

  @Expose()
  @Type(() => PlanUsageDto)
  @ApiProperty({ type: PlanUsageDto })
  usage!: PlanUsageDto;
}
