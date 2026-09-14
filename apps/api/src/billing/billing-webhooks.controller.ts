import { Controller, HttpCode, HttpStatus, Post, Req, RawBodyRequest, UnauthorizedException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  StripeAdapter,
  RazorpayAdapter,
  PaymentProviderAdapter,
} from '@shift-tracker/payment-providers';
import { BillingEventProcessor } from './billing-event.processor';

/**
 * BILLING_FDD §6/§9/§11 (Phase B2) — `POST /billing/webhooks/stripe` and
 * `POST /billing/webhooks/razorpay`. Deliberately its own controller with no class-level
 * `@UseGuards`/`@UseInterceptors` — same reasoning as `DevicesController.redeem`'s doc comment:
 * this is the one, sanctioned unauthenticated write on `BillingEvent`, so it carries none of
 * `JwtAuthGuard`/`TenantGuard`/`RolesGuard`. Signature verification (`verifyWebhookSignature`)
 * IS the real security boundary here, not a Nest guard — it runs first, and no DB write happens
 * before it passes.
 *
 * Which adapter to use is determined by which route was hit (not by any per-company lookup —
 * there is no company known yet at this point), per BILLING_FDD §6's "two routes, one per
 * provider" design; `PaymentProviderFactory` (which resolves per-Company) is the wrong tool
 * here for exactly that reason.
 */
@ApiExcludeController()
@Controller('billing/webhooks')
export class BillingWebhooksController {
  constructor(
    private readonly stripeAdapter: StripeAdapter,
    private readonly razorpayAdapter: RazorpayAdapter,
    private readonly prisma: PrismaService,
    private readonly billingEventProcessor: BillingEventProcessor,
    private readonly rateLimiter: RateLimiterService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('BillingWebhooksController');
  }

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  async handleStripe(@Req() req: RawBodyRequest<Request>): Promise<{ received: boolean }> {
    return this.handleWebhook('STRIPE', this.stripeAdapter, req);
  }

  @Post('razorpay')
  @HttpCode(HttpStatus.OK)
  async handleRazorpay(@Req() req: RawBodyRequest<Request>): Promise<{ received: boolean }> {
    return this.handleWebhook('RAZORPAY', this.razorpayAdapter, req);
  }

  private async handleWebhook(
    provider: 'STRIPE' | 'RAZORPAY',
    adapter: PaymentProviderAdapter,
    req: RawBodyRequest<Request>,
  ): Promise<{ received: boolean }> {
    // Coarse, provider-scoped abuse guard (TDD §12's `throttle:<name>:<scope>` pattern) run
    // BEFORE signature verification — there is no company/restaurant/email scope available at
    // this unauthenticated route (same gap `DevicesController.redeem`'s doc comment calls out
    // for its own IP+global-cap fallback), so provider is the only pre-verification scope on
    // hand. Not a substitute for signature verification, just bounds the cost of a flood of
    // garbage bodies hitting `verifyWebhookSignature` before that check rejects them.
    await this.rateLimiter.assertWithinLimit('billing-webhook', provider, 300, 60);

    const rawBody = req.rawBody;
    const headers = req.headers as Record<string, string>;
    if (!rawBody || !adapter.verifyWebhookSignature(rawBody, headers)) {
      // 401, no DB writes at all — per BILLING_FDD §6/§11 "reject immediately on failure."
      throw new UnauthorizedException('Invalid webhook signature.');
    }

    let normalizedEvent;
    try {
      normalizedEvent = adapter.parseWebhookEvent(rawBody, headers);
    } catch (err) {
      // An event type we have no NormalizedBillingEvent mapping for (each adapter throws on
      // this, deliberately, per its own doc comment) — a provider retry won't fix that; ack
      // 200 so the provider stops retrying, write nothing.
      this.logger.warn({ err }, 'billing webhook: unmapped event type, acking without processing');
      return { received: true };
    }

    try {
      const created = await this.prisma.billingEvent.create({
        data: {
          provider,
          providerEventId: normalizedEvent.providerEventId,
          type: normalizedEvent.type,
          // BILLING_FDD §4/§6 — the normalized event itself (not a second raw JSON.parse of
          // the body) is what the queued processor actually needs to act on; `companyId` stays
          // null here regardless of whether SUBSCRIPTION_CREATED happens to carry one on the
          // event object — resolution/attachment is the processor's job (BILLING_FDD's
          // Constraints: "insert with companyId: null initially... processor resolves/attaches
          // it"), not this controller's.
          payloadRaw: normalizedEvent as unknown as Prisma.InputJsonValue,
          companyId: null,
        },
      });
      await this.billingEventProcessor.enqueueProcessEvent(created.id);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        // Duplicate delivery (BILLING_FDD §4/§6's idempotency guard) — no-op, no second job
        // enqueued, still ack 200.
        this.logger.info({ providerEventId: normalizedEvent.providerEventId }, 'billing webhook: duplicate delivery, no-op');
        return { received: true };
      }
      throw err;
    }

    return { received: true };
  }
}
