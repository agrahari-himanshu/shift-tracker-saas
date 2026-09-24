import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/** BILLING_FDD §4 — a single `Invoice` row for `GET /billing/invoices` history. */
@Exclude()
export class InvoiceResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty({ enum: ['STRIPE', 'RAZORPAY'] })
  provider!: string;

  @Expose()
  @ApiProperty()
  amount!: string;

  /**
   * BILLING_FDD §2/§14 (2026-09-24, product decision C6) — normalized tax breakdown, `null`
   * when the provider's tax engine didn't compute one for this invoice (e.g. Razorpay, which
   * has no native automatic tax engine on its Subscriptions API — see `RazorpayAdapter`'s doc
   * comment) rather than a synthesized `0`.
   */
  @Expose()
  @ApiProperty({ nullable: true })
  subtotalAmount!: string | null;

  @Expose()
  @ApiProperty({ nullable: true })
  taxAmount!: string | null;

  @Expose()
  @ApiProperty()
  currency!: string;

  @Expose()
  @ApiProperty({ enum: ['PENDING', 'PAID', 'FAILED', 'VOID'] })
  status!: string;

  @Expose()
  @ApiProperty()
  issuedAt!: Date;

  @Expose()
  @ApiProperty({ nullable: true })
  paidAt!: Date | null;
}

/**
 * BILLING_FDD §9's list-endpoint convention (mirrors `PaginatedMembersResponseDto` — TDD §13's
 * existing pagination shape: `items`/`total`/`page`/`pageSize`).
 */
@Exclude()
export class PaginatedInvoicesResponseDto {
  @Expose()
  @Type(() => InvoiceResponseDto)
  @ApiProperty({ type: [InvoiceResponseDto] })
  items!: InvoiceResponseDto[];

  @Expose()
  @ApiProperty()
  total!: number;

  @Expose()
  @ApiProperty()
  page!: number;

  @Expose()
  @ApiProperty()
  pageSize!: number;
}
