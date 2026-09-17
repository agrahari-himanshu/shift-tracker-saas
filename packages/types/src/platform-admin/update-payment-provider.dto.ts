import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

/**
 * BILLING_FDD B1 phase-table row ("RazorpayAdapter + per-company provider selection") — request
 * body for `PATCH /platform/companies/:id/payment-provider`. Mirrors
 * `UpsertPayrollPolicyRequestDto`'s pattern of reusing the Prisma enum's literal values directly
 * (`STRIPE`/`RAZORPAY`) rather than re-deriving them, without this package taking on a
 * `@prisma/client` dependency it doesn't otherwise have.
 *
 * Tenant identity (`companyId`) is never in this body — it's the `:id` route param, resolved
 * the same way `suspend`/`reinstate` resolve it.
 */
export class UpdatePaymentProviderDto {
  @IsEnum(['STRIPE', 'RAZORPAY'])
  @ApiProperty({ enum: ['STRIPE', 'RAZORPAY'], example: 'RAZORPAY' })
  paymentProvider!: 'STRIPE' | 'RAZORPAY';
}
