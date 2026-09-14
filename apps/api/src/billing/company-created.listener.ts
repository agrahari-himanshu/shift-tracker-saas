import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PinoLogger } from 'nestjs-pino';
import { PlanKey } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import type { CompanyCreatedEventPayload } from '../auth/auth.service';

/**
 * BILLING_FDD §7 / TDD §7.4 — the listener that concrete-izes the "Signup: Company created ->
 * Subscription created" line. `auth` emits `company.created` post-commit with no dependency on
 * `billing` (§7.1's one-directional rule); this is the one, sanctioned consumer.
 *
 * Status/`trialEndsAt` branch on the resolved plan's `trialDays`, not on whether a plan was
 * explicitly requested (BILLING_FDD §3/§7, TDD §7.4's 2026-09-09 revision note):
 *  - `trialDays > 0` (any paid tier requested via `requestedPlanKey`) -> `status=TRIALING`,
 *    `trialEndsAt = now + plan.trialDays days`.
 *  - `trialDays = 0` (FREE's case, always -- BILLING_FDD §3, and what a signup with no
 *    `requestedPlanKey` resolves to) -> `status=ACTIVE`, `trialEndsAt = null`. A `TRIALING`
 *    subscription whose trial window is already closed at creation is a false status, not a
 *    harmless default.
 *
 * `provider`/`providerCustomerId`/`providerSubscriptionId`: per the 2026-09-14 product-owner
 * decision (BILLING_FDD §4/§7 revision notes), neither branch here makes a real provider API
 * call, so there is no real `providerCustomerId`/`providerSubscriptionId` to store yet -- both
 * stay `null` (the schema was migrated to make them nullable for exactly this reason; see
 * `prisma/migrations/20260914000000_subscription_provider_ids_nullable`). `provider` is read
 * from `Company.paymentProvider` (BILLING_FDD §5, Phase B1's per-company provider selection --
 * `prisma/migrations/20260914010000_add_company_payment_provider`) rather than hardcoded to
 * `STRIPE`: it is genuinely known at signup (the field defaults to `STRIPE` but a company may
 * already be provisioned onto `RAZORPAY`), unlike the two provider-object ids above.
 *
 * Runs inside `runWithTenantContext` (like `AiScheduleHandler.runGenerate`) since `Subscription`
 * is a tenant-scoped model (TDD §4.1) and this listener has no HTTP request/`TenantGuard` to
 * establish that context -- `company.created` fires from inside `AuthService`'s own request,
 * but `EventEmitter2`'s synchronous-by-default emit still runs listeners outside any guard.
 *
 * `AuthService.signup` now `await`s `eventEmitter.emitAsync('company.created', ...)` (fixing a
 * race where the signup response could return before this listener's `Subscription.create`
 * committed -- TDD §7.4). But `emitAsync` resolves via `Promise.all` over every listener, so an
 * *uncaught* exception here would now propagate straight through that `await` in `signup` and
 * fail an HTTP response for a signup whose `User`/`Company`/`CompanyMembership` transaction has
 * already committed -- and since `signup` 409s on an existing email, the account would then have
 * no self-service way to retry and get a `Subscription` created. This listener must therefore
 * never let an unexpected failure escape: every failure mode (the known unknown-plan-key case,
 * and any unknown one) is caught, logged, and swallowed here, same as `feature-flags`' safe
 * default behavior when no real plan/flag state exists (TDD §7.1) -- "no Subscription row yet"
 * is the deliberately-safe degraded state, never a failed signup.
 */
@Injectable()
export class CompanyCreatedListener {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('CompanyCreatedListener');
  }

  @OnEvent('company.created')
  async handleCompanyCreated(payload: CompanyCreatedEventPayload): Promise<void> {
    try {
      await runWithTenantContext({ companyId: payload.companyId }, async () => {
        const planKey = (payload.requestedPlanKey as PlanKey | undefined) ?? PlanKey.FREE;
        const [plan, company] = await Promise.all([
          this.prisma.plan.findUnique({ where: { key: planKey } }),
          this.prisma.company.findUniqueOrThrow({ where: { id: payload.companyId } }),
        ]);
        if (!plan) {
          // A requested plan key that doesn't exist in the seeded catalog is a caller/config
          // error, not a reason to silently fall back to FREE (that would hide a real
          // misconfiguration) or to crash signup itself (this listener runs post-commit, after
          // the HTTP response for signup may already have been sent) -- log and stop.
          this.logger.error({ companyId: payload.companyId, planKey }, 'company.created listener: unknown plan key, no Subscription created');
          return;
        }

        const now = new Date();
        const isTrial = plan.trialDays > 0;
        const currentPeriodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

        await this.prisma.subscription.create({
          data: {
            companyId: payload.companyId,
            planId: plan.id,
            // See this class's doc comment -- read from the company's own provider selection
            // (BILLING_FDD §5), not hardcoded.
            provider: company.paymentProvider,
            providerCustomerId: null,
            providerSubscriptionId: null,
            status: isTrial ? 'TRIALING' : 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd,
            trialEndsAt: isTrial ? new Date(now.getTime() + plan.trialDays * 24 * 60 * 60 * 1000) : null,
          },
        });
      });
    } catch (err) {
      // See class doc comment: `signup` now awaits this listener via `emitAsync`, so an
      // unhandled rejection here would fail an already-committed signup response. Log and
      // swallow instead -- the company is left without a Subscription row, which is the same
      // safe "no plan resolved yet" state the unknown-plan-key branch above already produces
      // deliberately, not a new failure mode.
      this.logger.error(
        { companyId: payload.companyId, err },
        'company.created listener: failed to create initial Subscription, no Subscription created',
      );
    }
  }
}
