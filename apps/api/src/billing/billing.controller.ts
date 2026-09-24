import { Body, Controller, Get, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  StartCheckoutRequestDto,
  CancelSubscriptionRequestDto,
  CancelSubscriptionResponseDto,
  SubscriptionResponseDto,
  PaginatedInvoicesResponseDto,
  CheckoutResponseDto,
} from '@shift-tracker/types';
import type { PlanKey } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { BillingService } from './billing.service';

/**
 * BillingController — BILLING_FDD §9/§10 (Phase B3). Self-service billing settings surface for
 * `apps/web-admin`'s Billing settings screen: current plan/usage, invoice history, and the two
 * Owner-initiated actions (`startCheckout`/`cancelSubscription`) that already exist on
 * `BillingService` (BILLING_FDD §7, Phase B0/B1) but had no HTTP surface until now.
 *
 * Guard stack mirrors `RestaurantsController`/`CompaniesController`, not
 * `PlatformAdminController`'s cross-tenant pattern: `TenantGuard` resolves `companyId` from the
 * caller's own JWT/membership (never from the request body/query — BILLING_FDD §4's tenant-owned
 * rule, TDD §4), and `RolesGuard` + `@Roles('OWNER')` restricts every route here to the Company
 * Owner (BILLING_FDD §10 — "visible only to the Company Owner role, not Restaurant Manager").
 *
 * Request-time audit decision (BILLING_FDD §8's 2026-09-14 revision note, settled — no longer
 * "flagged for product-owner"): `startCheckout` and `cancelSubscription` are NOT the same shape
 * and don't get the same answer.
 *   - `POST /billing/checkout` stays unaudited: it never writes a `Subscription`/`Invoice` row
 *     itself (see `BillingService`'s own doc comment — that write only happens once the
 *     provider's webhook confirms, via `ProcessBillingEventJob`, which already records an
 *     `AuditLog` row with `actorUserId: null` for that system-driven transition). No local
 *     mutation occurs here, so there's nothing of this controller's own to audit.
 *   - `POST /billing/cancel` IS audited, via `@Audit(...)` below. Unlike checkout, this is the
 *     OWNER unilaterally requesting a downgrade that, once the webhook confirms, silently
 *     degrades the company to `FREE.featureKeys` (§8) — a real human actor made a real decision
 *     here, so `actorUserId: null` would be dishonest, not just incomplete. This is the same
 *     precedent already set by `PATCH /platform/companies/:id/payment-provider`
 *     (`company.payment_provider_updated`) — an admin-driven action audited at the point of the
 *     HTTP request, distinct from any later system-confirmed effect.
 */
@ApiTags('billing')
@ApiBearerAuth('access-token')
@Controller('billing')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
@Roles('OWNER')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  /**
   * GET /billing/subscription
   * Current plan, status, period/trial dates, and usage vs. plan limits for the caller's
   * company (BILLING_FDD §9/§10).
   */
  @Get('subscription')
  async getSubscription(@CurrentUser() user: AuthenticatedUser): Promise<SubscriptionResponseDto> {
    const { subscription, restaurantCount, staffCount } = await this.billingService.getSubscriptionSummary(
      user.companyId!,
    );
    return plainToInstance(
      SubscriptionResponseDto,
      {
        planKey: subscription.plan.key,
        planName: subscription.plan.name,
        status: subscription.status,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        trialEndsAt: subscription.trialEndsAt,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        dunningStatus: this.billingService.getDunningStatus(subscription),
        usage: {
          restaurants: { used: restaurantCount, limit: subscription.plan.maxRestaurants },
          staff: { used: staffCount, limit: subscription.plan.maxStaffPerRestaurant },
        },
      },
      { excludeExtraneousValues: true },
    );
  }

  /**
   * GET /billing/invoices
   * Paginated `Invoice` row history for the caller's company (BILLING_FDD §4), following
   * `GET /companies/:id/members`'s existing `page`/`pageSize` query-param convention.
   */
  @Get('invoices')
  async listInvoices(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ): Promise<PaginatedInvoicesResponseDto> {
    const result = await this.billingService.listInvoices(user.companyId!, Number(page), Number(pageSize));
    return plainToInstance(
      PaginatedInvoicesResponseDto,
      {
        ...result,
        items: result.items.map((invoice) => ({
          ...invoice,
          amount: invoice.amount.toString(),
          subtotalAmount: invoice.subtotalAmount != null ? invoice.subtotalAmount.toString() : null,
          taxAmount: invoice.taxAmount != null ? invoice.taxAmount.toString() : null,
        })),
      },
      { excludeExtraneousValues: true },
    );
  }

  /**
   * POST /billing/checkout
   * Starts a hosted-checkout session for the requested plan (BILLING_FDD §5/§10) — the
   * frontend redirects the browser to the returned `checkoutUrl`. Deliberately NOT `@Audit(...)`
   * — no local mutation occurs here (see class doc comment); the settled decision (BILLING_FDD
   * §8's 2026-09-14 revision note).
   */
  @Post('checkout')
  async startCheckout(
    @Body() body: StartCheckoutRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CheckoutResponseDto> {
    const result = await this.billingService.startCheckout(user.companyId!, body.planKey as PlanKey);
    return plainToInstance(CheckoutResponseDto, result, { excludeExtraneousValues: true });
  }

  /**
   * POST /billing/cancel
   * Cancels the caller's company's live subscription (BILLING_FDD §7) — `atPeriodEnd: true` is
   * the normal path (access continues through the already-paid period). Audited at request time
   * with the real caller as `actorUserId` (BILLING_FDD §8's 2026-09-14 revision note, settled —
   * see class doc comment for why this differs from `startCheckout`). `entityIdFrom: 'response'`
   * resolves `entityId` off `CancelSubscriptionResponseDto.id`, which is why
   * `BillingService.cancelSubscription` returns `{ id }` instead of `void` — without a real
   * entity id, `AuditLogInterceptor` would silently skip writing the row. `atPeriodEnd` doesn't
   * need a bespoke `metadata` option on `@Audit(...)` (no such option exists on
   * `AuditMetadata`) — it's already captured verbatim under `metadata.body` via the
   * interceptor's existing (redacted) request-body capture.
   */
  @Post('cancel')
  @Audit({ action: 'billing.cancellation_requested', entityType: 'Subscription', entityIdFrom: 'response' })
  async cancelSubscription(
    @Body() body: CancelSubscriptionRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CancelSubscriptionResponseDto> {
    const result = await this.billingService.cancelSubscription(user.companyId!, body.atPeriodEnd);
    return plainToInstance(CancelSubscriptionResponseDto, result, { excludeExtraneousValues: true });
  }
}
