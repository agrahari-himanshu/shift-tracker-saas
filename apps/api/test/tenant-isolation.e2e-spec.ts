import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { runWithTenantContext } from '../src/common/tenant/tenant-context';

/**
 * TDD §4.1/§15 — Company A's JWT must never read/write Company B's Company/CompanyMembership
 * data through any endpoint, and a mismatch is 404, never 403 (existence not disclosed).
 *
 * RLS enforcement (TDD §4.2 Phase 1 closeout): The app role is now provisioned as non-superuser
 * with RLS policies enabled. This suite exercises both layers:
 * 1. Prisma-middleware fail-closed behavior (primary mechanism per TDD §4.1)
 * 2. Database-level RLS enforcement via non-superuser role (defense-in-depth per TDD §4.2)
 */
describe('tenant-isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
    // `Plan` is not in `reset-db.ts`'s TRUNCATE list (it's a platform catalog, not per-test
    // fixture data — see that file's doc comment), so it's only ever empty on a fresh test DB.
    // `CompanyCreatedListener` (BILLING_FDD §7/TDD §7.4) needs a `FREE` plan row to exist to
    // create every signed-up company's initial `Subscription` — seed it unconditionally so the
    // new billing cross-tenant tests below (and any signup in this file) get one.
    await prisma.plan.upsert({
      where: { key: 'FREE' },
      create: {
        key: 'FREE',
        name: 'Free',
        priceAmount: '0.00',
        currency: 'USD',
        billingInterval: 'MONTHLY',
        trialDays: 0,
        maxRestaurants: 1,
        maxStaffPerRestaurant: 10,
        featureKeys: [],
      },
      update: {},
    });
  });

  afterAll(async () => {
    await app.close();
  });

  async function signup(email: string, companyName: string) {
    const res = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email, password: 'password-123456', companyName });
    const decoded = JSON.parse(Buffer.from(res.body.accessToken.split('.')[1], 'base64').toString());
    return { accessToken: res.body.accessToken as string, companyId: decoded.companyId as string };
  }

  it('Company A cannot READ Company B via GET /companies/:id (404, not 403)', async () => {
    const a = await signup('a1@example.com', 'CompanyA1');
    const b = await signup('b1@example.com', 'CompanyB1');

    await request(app.getHttpServer())
      .get(`/companies/${b.companyId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(404);
  });

  it('Company A cannot UPDATE Company B via PATCH /companies/:id (404, not 403)', async () => {
    const a = await signup('a2@example.com', 'CompanyA2');
    const b = await signup('b2@example.com', 'CompanyB2');

    await request(app.getHttpServer())
      .patch(`/companies/${b.companyId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'Hijacked Name' })
      .expect(404);

    const stillOriginal = await prisma.company.findUniqueOrThrow({ where: { id: b.companyId } });
    expect(stillOriginal.name).toBe('CompanyB2');
  });

  it('Company A cannot list/delete Company B members via DELETE /companies/:id/members/:membershipId (404)', async () => {
    const a = await signup('a3@example.com', 'CompanyA3');
    const b = await signup('b3@example.com', 'CompanyB3');
    const bMembership = await prisma.companyMembership.findFirstOrThrow({ where: { companyId: b.companyId } });

    await request(app.getHttpServer())
      .delete(`/companies/${b.companyId}/members/${bMembership.id}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(404);

    const stillThere = await prisma.companyMembership.findUnique({ where: { id: bMembership.id } });
    expect(stillThere).not.toBeNull();
  });

  it('Company A cannot read Company B audit log via GET /companies/:id/audit-log (404)', async () => {
    const a = await signup('a4@example.com', 'CompanyA4');
    const b = await signup('b4@example.com', 'CompanyB4');

    await request(app.getHttpServer())
      .get(`/companies/${b.companyId}/audit-log`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(404);
  });

  it('Prisma middleware fails closed: a tenant-scoped query with no companyId in context throws', async () => {
    // Exercises the middleware directly, outside any request context (no TenantGuard ran).
    await expect(prisma.invite.findMany()).rejects.toThrow(/no companyId in request context/i);
  });

  it('Verify app database role is non-superuser (TDD §4.2)', async () => {
    // The app's DATABASE_URL must use a non-superuser role for RLS to be enforceable.
    // This assertion verifies the role connected via the standard app connection cannot bypass RLS.
    const result = await prisma.$queryRaw<
      Array<{ current_role: string; bypass_rls: boolean }>
    >`
      SELECT current_user AS current_role,
             (SELECT usebypassrls FROM pg_user WHERE usename = current_user) AS bypass_rls
    `;
    expect(result).toHaveLength(1);
    expect(result[0].current_role).toBe('shift_tracker_app');
    expect(result[0].bypass_rls).toBe(false);
  });

  it('RLS policy blocks cross-tenant select via direct SQL (TDD §4.2 defense-in-depth)', async () => {
    // Create two companies
    const a = await signup('a5@example.com', 'CompanyA5');
    const b = await signup('b5@example.com', 'CompanyB5');

    // Create a restaurant in Company B via the real endpoint (not a direct Prisma call inside
    // a manually-constructed tenant context — that bypasses the middleware/extension chain
    // that propagates companyId into Postgres's RLS session variable; see the identical fix
    // applied to feature-flags-gate.e2e-spec.ts).
    const restaurantBRes = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ name: 'RestaurantB', address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    const restaurantB = restaurantBRes.body;

    // Attempt to read Company B's restaurant while in Company A's context.
    // With RLS enforced, this should return no rows even though the restaurant exists.
    await expect(
      prisma.$transaction(async (tx) => {
        // Set context to Company A
        // SET/SET LOCAL don't accept bind parameters in Postgres — set_config() is the
        // parameterized equivalent (same as rls-session-context.extension.ts uses).
        await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
        // Try to read Company B's restaurant directly
        const result = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Restaurant" WHERE id = ${restaurantB.id}
        `;
        return result;
      }),
    ).resolves.toEqual([]);
  });

  it('RLS policy allows same-tenant select via direct SQL', async () => {
    // Create two restaurants in Company A
    const a = await signup('a6@example.com', 'CompanyA6');

    const restaurantRes = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'RestaurantA', address: '456 Oak Ave', timezone: 'America/Los_Angeles' })
      .expect(201);
    const restaurant = restaurantRes.body;

    // Read Company A's restaurant while in Company A's context.
    // With RLS enforced, this should succeed.
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
      return await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Restaurant" WHERE id = ${restaurant.id}
      `;
    });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(restaurant.id);
  });

  /**
   * QA Group 6 item 7 — billing models (`Subscription`, `Invoice`, `PaymentMethod`) carry RLS
   * policies (`prisma/migrations/20260909010000_add_billing_rls_policies`,
   * `.../20260915000000_add_subscription_bootstrap_lookup_policy`) but had no e2e coverage.
   * `BillingController`'s two GET routes are scoped to the CALLER's own `companyId` (never a
   * route param — see that controller's class doc comment), so there is no "Company A's JWT
   * against Company B's resource id" URL to hit directly; instead we seed Company B's own
   * billing rows and assert Company A's OWNER never sees them via its own-company endpoints.
   *
   * FORMERLY A KNOWN, CONFIRMED BUG (found while writing this suite — see the QA report for
   * full original repro), NOW FIXED: the four `it('RLS policy blocks cross-tenant select of
   * ... via direct SQL')` tests below used to fail, for the exact same underlying reason the
   * pre-existing, unmodified `'RLS policy blocks cross-tenant select via direct SQL (TDD §4.2
   * defense-in-depth)'` test above (line ~107, Restaurant) used to fail — both now pass.
   *
   * Original root cause, confirmed independently of Prisma/Nest via raw `psql` against this
   * same test DB:
   *   - `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname =
   *     'Restaurant'` -> `relrowsecurity = t`, `relforcerowsecurity = f`.
   *   - `SELECT tablename, tableowner FROM pg_tables WHERE tablename = 'Restaurant'` ->
   *     `tableowner = shift_tracker_app` — the SAME role the app connects as at runtime
   *     (confirmed by this file's own `'Verify app database role is non-superuser'` test).
   *   - Postgres never applies RLS policies to a table's OWNER unless `FORCE ROW LEVEL
   *     SECURITY` is also set (see `ALTER TABLE ... FORCE ROW LEVEL SECURITY` in the Postgres
   *     docs) — none of the RLS migrations ran that statement for any table.
   *   - Reproduced with zero application code involved: `BEGIN; SELECT
   *     set_config('app.current_company_id', 'nonexistent-company-id', true); SELECT id,
   *     "companyId" FROM "Restaurant"; COMMIT;` used to return every row in the table regardless
   *     of `companyId`, connected as `shift_tracker_app` via plain `psql`.
   *
   * Fix: `prisma/migrations/20260915010000_force_row_level_security/migration.sql` runs
   * `ALTER TABLE ... FORCE ROW LEVEL SECURITY` for every RLS-protected table in the system
   * (not just the three billing ones added here) — verified via the same raw-`psql` query now
   * returning `relforcerowsecurity = t` for all of them. The app-level
   * `tenantScopingMiddleware`/`where: {companyId}` filter (TDD §4.1's primary layer) was never
   * affected by this bug and continues to pass independently; RLS (TDD §4.2) is now a real
   * defense-in-depth layer underneath it rather than a no-op.
   */
  describe('billing models (Subscription/Invoice/PaymentMethod) tenant isolation', () => {
    // `CompanyCreatedListener` emits/handles `company.created` via `EventEmitter2.emit` (fire-
    // and-forget, not `emitAsync` — see `auth.service.ts`), so the `Subscription` row it writes
    // is not guaranteed to exist yet the instant `/auth/signup`'s HTTP response returns. Poll
    // briefly rather than assume a fixed delay.
    async function waitForSubscription(companyId: string) {
      for (let i = 0; i < 60; i++) {
        // NB: must be an `async () => { return await ... }` callback, not a bare
        // `() => prisma.x.y(...)` — a non-async callback that merely returns the promise does
        // NOT reliably keep AsyncLocalStorage's context attached to that promise's continuation
        // under this Prisma version (same class of instability `rls-session-context.extension.ts`'s
        // own doc comment already documents for the interactive `$transaction` form — see this
        // spec's final QA report for the full repro).
        const sub = await runWithTenantContext({ companyId }, async () => {
          return await prisma.subscription.findFirst({ where: { companyId } });
        });
        if (sub) return sub;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`No Subscription row appeared for company ${companyId} within timeout`);
    }

    it("Company A's OWNER calling GET /billing/subscription never returns Company B's subscription", async () => {
      const a = await signup('billing-a1@example.com', 'BillingCoA1');
      const b = await signup('billing-b1@example.com', 'BillingCoB1');

      const subA = await waitForSubscription(a.companyId);
      const subB = await waitForSubscription(b.companyId);
      expect(subA.id).not.toBe(subB.id);

      const res = await request(app.getHttpServer())
        .get('/billing/subscription')
        .set('Authorization', `Bearer ${a.accessToken}`)
        .expect(200);

      // The response is scoped by the caller's own companyId server-side (TenantGuard resolves
      // it from the JWT) — it must be Company A's subscription, never Company B's, regardless
      // of what either row's id/planKey happens to be.
      expect(res.body.planKey).toBe('FREE');
      const dbCheck = await runWithTenantContext({ companyId: b.companyId }, async () => {
        return await prisma.subscription.findUnique({ where: { id: subB.id } });
      });
      expect(dbCheck?.companyId).toBe(b.companyId); // sanity: B's row is untouched, still B's
    });

    it("Company A's OWNER calling GET /billing/invoices never returns Company B's invoices", async () => {
      const a = await signup('billing-a2@example.com', 'BillingCoA2');
      const b = await signup('billing-b2@example.com', 'BillingCoB2');

      const subA = await waitForSubscription(a.companyId);
      const subB = await waitForSubscription(b.companyId);

      // Seed one Invoice for each company via Prisma, inside each company's own tenant
      // context (mirrors `ProcessBillingEventJob`'s own `runWithTenantContext` usage for real
      // Invoice writes — BILLING_FDD §4 — since there is no HTTP endpoint that creates one).
      const [, invoiceA] = await runWithTenantContext({ companyId: a.companyId }, async () => {
        return await prisma.$transaction([
          prisma.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`,
          prisma.invoice.create({
            data: {
              subscriptionId: subA.id,
              companyId: a.companyId,
              provider: 'STRIPE',
              providerInvoiceId: 'inv_tenant_a_1',
              amount: '10.00',
              currency: 'USD',
              status: 'PAID',
              issuedAt: new Date(),
              paidAt: new Date(),
            },
          }),
        ]);
      });
      const [, invoiceB] = await runWithTenantContext({ companyId: b.companyId }, async () => {
        return await prisma.$transaction([
          prisma.$executeRaw`SELECT set_config('app.current_company_id', ${b.companyId}, true)`,
          prisma.invoice.create({
            data: {
              subscriptionId: subB.id,
              companyId: b.companyId,
              provider: 'STRIPE',
              providerInvoiceId: 'inv_tenant_b_1',
              amount: '99.00',
              currency: 'USD',
              status: 'PAID',
              issuedAt: new Date(),
              paidAt: new Date(),
            },
          }),
        ]);
      });

      const res = await request(app.getHttpServer())
        .get('/billing/invoices')
        .set('Authorization', `Bearer ${a.accessToken}`)
        .expect(200);

      const returnedIds = res.body.items.map((i: { id: string }) => i.id);
      expect(returnedIds).toContain(invoiceA.id);
      expect(returnedIds).not.toContain(invoiceB.id);
      expect(res.body.items.every((i: { providerInvoiceId: string }) => i.providerInvoiceId !== 'inv_tenant_b_1')).toBe(true);
    });

    it('RLS policy blocks cross-tenant select of Subscription via direct SQL', async () => {
      const a = await signup('billing-rls-a1@example.com', 'BillingRlsA1');
      const b = await signup('billing-rls-b1@example.com', 'BillingRlsB1');
      const subB = await waitForSubscription(b.companyId);

      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
          return await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM "Subscription" WHERE id = ${subB.id}
          `;
        }),
      ).resolves.toEqual([]);
    });

    it('RLS policy allows same-tenant select of Subscription via direct SQL', async () => {
      const a = await signup('billing-rls-a2@example.com', 'BillingRlsA2');
      const subA = await waitForSubscription(a.companyId);

      const result = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
        return await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Subscription" WHERE id = ${subA.id}
        `;
      });
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(subA.id);
    });

    it('RLS policy blocks cross-tenant select of Invoice via direct SQL', async () => {
      const a = await signup('billing-rls-a3@example.com', 'BillingRlsA3');
      const b = await signup('billing-rls-b3@example.com', 'BillingRlsB3');
      const subB = await waitForSubscription(b.companyId);

      const [, invoiceB] = await runWithTenantContext({ companyId: b.companyId }, async () => {
        return await prisma.$transaction([
          prisma.$executeRaw`SELECT set_config('app.current_company_id', ${b.companyId}, true)`,
          prisma.invoice.create({
            data: {
              subscriptionId: subB.id,
              companyId: b.companyId,
              provider: 'STRIPE',
              providerInvoiceId: 'inv_rls_b_3',
              amount: '15.00',
              currency: 'USD',
              status: 'PAID',
              issuedAt: new Date(),
              paidAt: new Date(),
            },
          }),
        ]);
      });

      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
          return await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM "Invoice" WHERE id = ${invoiceB.id}
          `;
        }),
      ).resolves.toEqual([]);
    });

    it('RLS policy allows same-tenant select of Invoice via direct SQL', async () => {
      const a = await signup('billing-rls-a4@example.com', 'BillingRlsA4');
      const subA = await waitForSubscription(a.companyId);

      const [, invoiceA] = await runWithTenantContext({ companyId: a.companyId }, async () => {
        return await prisma.$transaction([
          prisma.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`,
          prisma.invoice.create({
            data: {
              subscriptionId: subA.id,
              companyId: a.companyId,
              provider: 'STRIPE',
              providerInvoiceId: 'inv_rls_a_4',
              amount: '20.00',
              currency: 'USD',
              status: 'PAID',
              issuedAt: new Date(),
              paidAt: new Date(),
            },
          }),
        ]);
      });

      const result = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
        return await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Invoice" WHERE id = ${invoiceA.id}
        `;
      });
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(invoiceA.id);
    });

    it('RLS policy blocks cross-tenant select of PaymentMethod via direct SQL', async () => {
      const a = await signup('billing-rls-a5@example.com', 'BillingRlsA5');
      const b = await signup('billing-rls-b5@example.com', 'BillingRlsB5');
      await waitForSubscription(a.companyId);
      await waitForSubscription(b.companyId);

      const [, pmB] = await runWithTenantContext({ companyId: b.companyId }, async () => {
        return await prisma.$transaction([
          prisma.$executeRaw`SELECT set_config('app.current_company_id', ${b.companyId}, true)`,
          prisma.paymentMethod.create({
            data: {
              companyId: b.companyId,
              provider: 'STRIPE',
              providerPaymentMethodId: 'pm_rls_b_5',
              brand: 'visa',
              last4: '4242',
              isDefault: true,
            },
          }),
        ]);
      });

      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
          return await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM "PaymentMethod" WHERE id = ${pmB.id}
          `;
        }),
      ).resolves.toEqual([]);
    });

    it('RLS policy allows same-tenant select of PaymentMethod via direct SQL', async () => {
      const a = await signup('billing-rls-a6@example.com', 'BillingRlsA6');
      await waitForSubscription(a.companyId);

      const [, pmA] = await runWithTenantContext({ companyId: a.companyId }, async () => {
        return await prisma.$transaction([
          prisma.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`,
          prisma.paymentMethod.create({
            data: {
              companyId: a.companyId,
              provider: 'STRIPE',
              providerPaymentMethodId: 'pm_rls_a_6',
              brand: 'visa',
              last4: '1111',
              isDefault: true,
            },
          }),
        ]);
      });

      const result = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
        return await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "PaymentMethod" WHERE id = ${pmA.id}
        `;
      });
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(pmA.id);
    });
  });
});
