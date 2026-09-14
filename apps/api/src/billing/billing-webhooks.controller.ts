import { Controller, HttpCode, HttpStatus, Inject, Post, Req, RawBodyRequest, UnauthorizedException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { WebhookSignatureError, BillingWebhookService, BILLING_WEBHOOK_SERVICE_STRIPE, BILLING_WEBHOOK_SERVICE_RAZORPAY } from '@shift-tracker/webhooks';
import { PinoLogger } from 'nestjs-pino';

/**
 * BILLING_FDD §6/§9/§11 (Phase B2) — `POST /billing/webhooks/stripe` and
 * `POST /billing/webhooks/razorpay`. Deliberately its own controller with no class-level
 * `@UseGuards`/`@UseInterceptors` — same reasoning as `DevicesController.redeem`'s doc comment:
 * this is the one, sanctioned unauthenticated write on `BillingEvent`, so it carries none of
 * `JwtAuthGuard`/`TenantGuard`/`RolesGuard`. Signature verification IS the real security
 * boundary here, not a Nest guard — it happens inside `BillingWebhookService.receive`
 * (via `@shift-tracker/webhooks`'s `BaseWebhookService`) before any DB write, same invariant
 * as before this class delegated to it.
 *
 * The verify → parse → persist (idempotent) → enqueue sequence itself now lives in
 * `BillingWebhookService` (`@shift-tracker/webhooks`'s `BaseWebhookService`, following the
 * extraction pattern already used for `@shift-tracker/queue`/`@shift-tracker/payment-providers`)
 * — this controller's job shrinks to: rate-limit, pick the right per-provider service instance,
 * translate its result to the same HTTP behavior this route always had.
 */
@ApiExcludeController()
@Controller('billing/webhooks')
export class BillingWebhooksController {
  constructor(
    @Inject(BILLING_WEBHOOK_SERVICE_STRIPE) private readonly stripeWebhookService: BillingWebhookService,
    @Inject(BILLING_WEBHOOK_SERVICE_RAZORPAY) private readonly razorpayWebhookService: BillingWebhookService,
    private readonly rateLimiter: RateLimiterService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('BillingWebhooksController');
  }

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  async handleStripe(@Req() req: RawBodyRequest<Request>): Promise<{ received: boolean }> {
    return this.handleWebhook('STRIPE', this.stripeWebhookService, req);
  }

  @Post('razorpay')
  @HttpCode(HttpStatus.OK)
  async handleRazorpay(@Req() req: RawBodyRequest<Request>): Promise<{ received: boolean }> {
    return this.handleWebhook('RAZORPAY', this.razorpayWebhookService, req);
  }

  private async handleWebhook(
    provider: 'STRIPE' | 'RAZORPAY',
    webhookService: BillingWebhookService,
    req: RawBodyRequest<Request>,
  ): Promise<{ received: boolean }> {
    // Coarse, provider-scoped abuse guard (TDD §12's `throttle:<name>:<scope>` pattern) run
    // BEFORE signature verification — there is no company/restaurant/email scope available at
    // this unauthenticated route (same gap `DevicesController.redeem`'s doc comment calls out
    // for its own IP+global-cap fallback), so provider is the only pre-verification scope on
    // hand. Not a substitute for signature verification, just bounds the cost of a flood of
    // garbage bodies hitting `verifySignature` before that check rejects them.
    await this.rateLimiter.assertWithinLimit('billing-webhook', provider, 300, 60);

    const rawBody = req.rawBody;
    const headers = req.headers as Record<string, string>;

    if (!rawBody) {
      // No raw body at all can't even reach `verifySignature` meaningfully — same "401, no DB
      // writes at all" outcome as a signature that fails verification.
      throw new UnauthorizedException('Invalid webhook signature.');
    }

    try {
      const result = await webhookService.receive(rawBody, headers);
      if (result.status === 'unmapped') {
        // An event type we have no NormalizedBillingEvent mapping for — a provider retry won't
        // fix that; ack 200 so the provider stops retrying, write nothing.
        this.logger.warn('billing webhook: unmapped event type, acking without processing');
      }
      // The `duplicate` case's log line now lives in `BillingWebhookService.persist` (the
      // `P2002` catch), the only place that actually knows `providerEventId` without
      // re-inspecting `result.event` here — nothing further to log at this layer.
      return { received: true };
    } catch (err) {
      if (err instanceof WebhookSignatureError) {
        // 401, no DB writes at all — per BILLING_FDD §6/§11 "reject immediately on failure."
        throw new UnauthorizedException('Invalid webhook signature.');
      }
      throw err;
    }
  }
}
