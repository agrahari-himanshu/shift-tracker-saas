import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

/**
 * BILLING_FDD §7/§9 — request body for `POST /billing/checkout`. Mirrors
 * `UpdatePaymentProviderDto`'s pattern of reusing the Prisma enum's literal values directly
 * (`FREE`/`PRO`/`ENTERPRISE`) rather than re-deriving them, without this package taking on a
 * `@prisma/client` dependency it doesn't otherwise have.
 *
 * Tenant identity (`companyId`) is never in this body — it's resolved server-side from the
 * authenticated user's `TenantGuard`-populated context, never from client input.
 */
export class StartCheckoutRequestDto {
  @IsEnum(['FREE', 'PRO', 'ENTERPRISE'])
  @ApiProperty({ enum: ['FREE', 'PRO', 'ENTERPRISE'], example: 'PRO' })
  planKey!: 'FREE' | 'PRO' | 'ENTERPRISE';
}
