/**
 * Local-dev-only demo dataset spanning every model in prisma/schema.prisma — companies,
 * restaurants, staff, shifts, timelogs, devices, payroll policies, feature flags, invites, and
 * billing (BILLING_FDD §3/§4). Mirrors seed-features.ts/seed-plans.ts/seed-platform-admin.ts's
 * plain-PrismaClient script pattern (no Nest DI bootstrap).
 *
 * Idempotency: wipe-and-reseed. All demo rows hang off three well-known demo Company slugs
 * (`demo-harbor-grill`, `demo-north-star-cafe`, `demo-lighthouse-diner`); rerunning this script
 * deletes those companies (cascading to everything denormalized under them) and their owner/
 * manager Users, then reseeds from scratch. Simpler than diffing partial state for bulk demo
 * data that's meant to be disposable.
 *
 * Bcrypt cost 12 for User passwords, matching seed-platform-admin.ts; PIN_BCRYPT_COST 8 for
 * Staff PINs, matching staff.service.ts (TDD §3 — PIN hashing is deliberately cheaper than
 * password hashing since it's checked on every kiosk punch).
 *
 * Payroll formula followed exactly per TDD §8.1 (see payroll-adjustment.calculator.ts):
 * explicit breaks count first, auto-deduct is a fallback only when there was no explicit break
 * AND the (rounded) shift exceeds the threshold, paidMinutes = max(0, adjustedMinutes - breakMinutes).
 *
 * Usage: pnpm --filter api seed:demo-data
 */
import { Prisma, PrismaClient, RoundingDirection } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomInt, randomUUID, createHash } from 'node:crypto';

const PASSWORD_BCRYPT_COST = 12;
const PIN_BCRYPT_COST = 8;
const DEMO_PASSWORD = 'DemoPass123!';
const DEMO_PIN = '1234';

const DEMO_COMPANY_SLUGS = ['demo-harbor-grill', 'demo-north-star-cafe', 'demo-lighthouse-diner'];

const FEATURES: Array<{ key: string; description: string }> = [
  { key: 'AI_SCHEDULING', description: 'AI-assisted schedule generation (FDD §8.5)' },
  { key: 'DEVICE_AUTH_TOKENS', description: 'Kiosk device enrollment & long-lived device tokens (FDD §7.3)' },
  { key: 'PAYROLL_ADJUSTMENTS', description: 'Configurable payroll rounding/grace/auto-deduct rules (FDD §6)' },
];

const PLANS: Array<{
  key: 'FREE' | 'PRO' | 'ENTERPRISE';
  name: string;
  priceAmount: string;
  currency: string;
  billingInterval: 'MONTHLY' | 'YEARLY';
  trialDays: number;
  maxRestaurants: number | null;
  maxStaffPerRestaurant: number | null;
  aiGenerationsPerMonth: number | null;
  featureKeys: string[];
}> = [
  {
    key: 'FREE',
    name: 'Free',
    priceAmount: '0.00',
    currency: 'USD',
    billingInterval: 'MONTHLY',
    trialDays: 0,
    maxRestaurants: 1,
    maxStaffPerRestaurant: 10,
    aiGenerationsPerMonth: 10,
    featureKeys: [],
  },
  {
    key: 'PRO',
    name: 'Pro',
    priceAmount: '49.00',
    currency: 'USD',
    billingInterval: 'MONTHLY',
    trialDays: 14,
    maxRestaurants: 10,
    maxStaffPerRestaurant: 100,
    aiGenerationsPerMonth: 200,
    featureKeys: ['AI_SCHEDULING', 'DEVICE_AUTH_TOKENS', 'PAYROLL_ADJUSTMENTS'],
  },
  {
    key: 'ENTERPRISE',
    name: 'Enterprise',
    priceAmount: '199.00',
    currency: 'USD',
    billingInterval: 'MONTHLY',
    trialDays: 14,
    maxRestaurants: null,
    maxStaffPerRestaurant: null,
    aiGenerationsPerMonth: null,
    featureKeys: ['AI_SCHEDULING', 'DEVICE_AUTH_TOKENS', 'PAYROLL_ADJUSTMENTS'],
  },
];

function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function hashSecret(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function generateSixDigitCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

function daysFromNow(n: number): Date {
  return new Date(Date.now() + n * 24 * 60 * 60 * 1000);
}

function atHour(base: Date, hour: number, minute = 0): Date {
  const d = new Date(base);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// Applies the exact TDD §8.1 formula so seeded TimeLog rows are internally consistent, same as
// payroll-adjustment.calculator.ts (duplicated here rather than imported — this is a standalone
// script with no Nest module graph, matching the other three seed scripts' style).
interface DemoPolicy {
  roundingIncrementMinutes: number;
  roundingDirection: RoundingDirection;
  gracePeriodMinutes: number;
  autoDeductBreakMinutes: number;
  autoDeductBreakThresholdMinutes: number | null;
}

function applyRounding(minutes: number, increment: number, direction: RoundingDirection, graceMinutes: number): number {
  const remainder = minutes % increment;
  if (remainder === 0) return minutes;
  const floor = minutes - remainder;
  const ceil = floor + increment;
  switch (direction) {
    case 'UP':
      return ceil;
    case 'DOWN':
      return floor;
    case 'NEAREST':
    default:
      return remainder >= increment - graceMinutes ? ceil : remainder <= graceMinutes ? floor : remainder < increment / 2 ? floor : ceil;
  }
}

// TDD §8.1 revision note (2026-09-24): "multiple breaks per shift" replaces the single
// breakStartAt/breakEndAt pair with a `breaks` array summed across every closed entry — mirrors
// payroll-adjustment.calculator.ts's own change.
function computeDemoPaidMinutes(
  clockInAt: Date,
  clockOutAt: Date,
  breaks: { breakStartAt: Date; breakEndAt: Date | null }[],
  policy: DemoPolicy | null,
): { breakMinutes: number; paidMinutes: number } {
  const rawMinutes = Math.floor((clockOutAt.getTime() - clockInAt.getTime()) / 60_000);
  let adjustedMinutes = rawMinutes;
  if (policy && policy.roundingIncrementMinutes > 0) {
    adjustedMinutes = applyRounding(rawMinutes, policy.roundingIncrementMinutes, policy.roundingDirection, policy.gracePeriodMinutes);
  }
  let breakMinutes = 0;
  for (const b of breaks) {
    if (b.breakStartAt && b.breakEndAt) {
      breakMinutes += Math.floor((b.breakEndAt.getTime() - b.breakStartAt.getTime()) / 60_000);
    }
  }
  if (breakMinutes === 0 && policy?.autoDeductBreakThresholdMinutes != null && adjustedMinutes > policy.autoDeductBreakThresholdMinutes) {
    breakMinutes = policy.autoDeductBreakMinutes;
  }
  const paidMinutes = Math.max(0, adjustedMinutes - breakMinutes);
  return { breakMinutes, paidMinutes };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    // --- 0. Wipe any prior run's demo companies (cascades through denormalized children via
    // explicit deleteMany calls below, in FK-safe child-to-parent order) ---
    const existingDemoCompanies = await prisma.company.findMany({
      where: { slug: { in: DEMO_COMPANY_SLUGS } },
      select: { id: true, ownerUserId: true },
    });
    const existingCompanyIds = existingDemoCompanies.map((c) => c.id);
    if (existingCompanyIds.length > 0) {
      const demoRestaurants = await prisma.restaurant.findMany({ where: { companyId: { in: existingCompanyIds } }, select: { id: true } });
      const restaurantIds = demoRestaurants.map((r) => r.id);
      await prisma.auditLog.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.timeLog.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.shift.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.device.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.deviceEnrollmentCode.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.staff.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.restaurantManager.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.payrollAdjustmentPolicy.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.restaurant.deleteMany({ where: { id: { in: restaurantIds } } });
      await prisma.invite.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.companyFeatureFlag.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.invoice.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.paymentMethod.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.billingEvent.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.subscription.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      await prisma.companyMembership.deleteMany({ where: { companyId: { in: existingCompanyIds } } });
      // Company rows must go before their owner Users (Company.ownerUserId FK) — managers/
      // owners are separate User rows created only by this script (emails prefixed
      // demo-owner-/demo-manager-), safe to remove alongside their companies.
      await prisma.company.deleteMany({ where: { id: { in: existingCompanyIds } } });
      await prisma.user.deleteMany({ where: { email: { startsWith: 'demo-' } } });
    }

    // --- 1. Feature + Plan catalogs (upsert, shared platform catalog — not demo-scoped) ---
    for (const feature of FEATURES) {
      await prisma.feature.upsert({
        where: { key: feature.key },
        create: { key: feature.key, description: feature.description, defaultEnabled: false },
        update: { description: feature.description },
      });
    }
    for (const plan of PLANS) {
      await prisma.plan.upsert({
        where: { key: plan.key },
        create: { ...plan },
        update: {
          name: plan.name,
          priceAmount: plan.priceAmount,
          currency: plan.currency,
          billingInterval: plan.billingInterval,
          trialDays: plan.trialDays,
          maxRestaurants: plan.maxRestaurants,
          maxStaffPerRestaurant: plan.maxStaffPerRestaurant,
          aiGenerationsPerMonth: plan.aiGenerationsPerMonth,
          featureKeys: plan.featureKeys,
        },
      });
    }
    const planRows = await prisma.plan.findMany();
    const planByKey = new Map(planRows.map((p) => [p.key, p]));

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, PASSWORD_BCRYPT_COST);
    const pinHashDefault = await bcrypt.hash(DEMO_PIN, PIN_BCRYPT_COST);

    const companyDefs = [
      {
        slug: 'demo-harbor-grill',
        name: 'Harbor Grill Group',
        status: 'ACTIVE' as const,
        paymentProvider: 'STRIPE' as const,
        planKey: 'PRO' as const,
        subStatus: 'ACTIVE' as const,
        restaurantNames: [
          { name: 'Harbor Grill - Downtown', timezone: 'America/New_York', deviceAuthRequired: true },
          { name: 'Harbor Grill - Pier 5', timezone: 'America/New_York', deviceAuthRequired: false },
          { name: 'Harbor Grill - Uptown', timezone: 'America/New_York', deviceAuthRequired: true },
          { name: 'Harbor Grill - Airport', timezone: 'America/Chicago', deviceAuthRequired: false },
        ],
      },
      {
        slug: 'demo-north-star-cafe',
        name: 'North Star Cafe Co.',
        status: 'ACTIVE' as const,
        paymentProvider: 'STRIPE' as const,
        planKey: 'FREE' as const,
        subStatus: 'TRIALING' as const,
        restaurantNames: [
          { name: 'North Star Cafe - Main St', timezone: 'America/Denver', deviceAuthRequired: false },
          { name: 'North Star Cafe - Riverside', timezone: 'America/Denver', deviceAuthRequired: true },
          { name: 'North Star Cafe - Old Town', timezone: 'America/Los_Angeles', deviceAuthRequired: false },
        ],
      },
      {
        slug: 'demo-lighthouse-diner',
        name: 'Lighthouse Diner LLC',
        status: 'SUSPENDED' as const,
        paymentProvider: 'RAZORPAY' as const,
        planKey: 'ENTERPRISE' as const,
        subStatus: 'PAST_DUE' as const,
        restaurantNames: [
          { name: 'Lighthouse Diner - Boardwalk', timezone: 'America/New_York', deviceAuthRequired: true },
          { name: 'Lighthouse Diner - Marina', timezone: 'America/New_York', deviceAuthRequired: true },
          { name: 'Lighthouse Diner - Harbor View', timezone: 'America/New_York', deviceAuthRequired: false },
          { name: 'Lighthouse Diner - East Bay', timezone: 'Europe/London', deviceAuthRequired: false },
          { name: 'Lighthouse Diner - West Bay', timezone: 'Europe/London', deviceAuthRequired: true },
        ],
      },
    ];

    let totalRestaurants = 0;
    let totalStaff = 0;
    let totalShifts = 0;
    let totalTimeLogs = 0;
    let totalDevices = 0;
    let totalEnrollmentCodes = 0;
    let totalPolicies = 0;
    let totalFlags = 0;
    let totalInvites = 0;
    let totalInvoices = 0;
    let totalBillingEvents = 0;
    let totalAuditLogs = 0;

    for (const [companyIndex, def] of companyDefs.entries()) {
      const ownerEmail = `demo-owner-${def.slug}@example.com`;
      const ownerUser = await prisma.user.create({
        data: { email: ownerEmail, passwordHash, emailVerifiedAt: new Date(), isPlatformAdmin: false },
      });

      const company = await prisma.company.create({
        data: {
          name: def.name,
          slug: def.slug,
          status: def.status,
          paymentProvider: def.paymentProvider,
          ownerUserId: ownerUser.id,
          planStatus: 'ACTIVE',
        },
      });

      await prisma.companyMembership.create({
        data: { userId: ownerUser.id, companyId: company.id, role: 'OWNER' },
      });

      await prisma.auditLog.create({
        data: {
          companyId: company.id,
          actorUserId: ownerUser.id,
          action: 'company.created',
          entityType: 'Company',
          entityId: company.id,
          metadata: { name: def.name, slug: def.slug },
        },
      });
      totalAuditLogs++;

      // 1-2 manager Users per company
      const managerCount = 1 + (companyIndex % 2);
      const managerUsers = [];
      for (let m = 0; m < managerCount; m++) {
        const managerEmail = `demo-manager-${m + 1}-${def.slug}@example.com`;
        const managerUser = await prisma.user.create({
          data: { email: managerEmail, passwordHash, emailVerifiedAt: new Date(), isPlatformAdmin: false },
        });
        await prisma.companyMembership.create({
          data: { userId: managerUser.id, companyId: company.id, role: 'MANAGER' },
        });
        managerUsers.push(managerUser);
      }

      // Company-scope payroll policy
      const companyPolicyDef: DemoPolicy = {
        roundingIncrementMinutes: 15,
        roundingDirection: RoundingDirection.NEAREST,
        gracePeriodMinutes: 3,
        autoDeductBreakMinutes: 30,
        autoDeductBreakThresholdMinutes: 360,
      };
      const companyPolicy = await prisma.payrollAdjustmentPolicy.create({
        data: {
          scope: 'COMPANY',
          companyId: company.id,
          restaurantId: null,
          ...companyPolicyDef,
        },
      });
      totalPolicies++;

      // Feature flag overrides (varied per company)
      const flagKeys = ['AI_SCHEDULING', 'DEVICE_AUTH_TOKENS', 'PAYROLL_ADJUSTMENTS'];
      for (let i = 0; i < 2; i++) {
        const key = flagKeys[(companyIndex + i) % flagKeys.length];
        const enabled = (companyIndex + i) % 2 === 0;
        await prisma.companyFeatureFlag.upsert({
          where: { companyId_featureKey: { companyId: company.id, featureKey: key } },
          create: { companyId: company.id, featureKey: key, enabled, updatedByUserId: ownerUser.id },
          update: { enabled, updatedByUserId: ownerUser.id },
        });
        totalFlags++;
        await prisma.auditLog.create({
          data: {
            companyId: company.id,
            actorUserId: ownerUser.id,
            action: 'feature_flag.updated',
            entityType: 'CompanyFeatureFlag',
            entityId: key,
            metadata: { featureKey: key, enabled },
          },
        });
        totalAuditLogs++;
      }

      // Invites: pending, consumed, expired
      const inviteDefs = [
        { email: `pending-invite-${def.slug}@example.com`, role: 'MANAGER' as const, consumed: false, expired: false },
        { email: `consumed-invite-${def.slug}@example.com`, role: 'MANAGER' as const, consumed: true, expired: false },
        { email: `expired-invite-${def.slug}@example.com`, role: 'OWNER' as const, consumed: false, expired: true },
      ];
      for (const inv of inviteDefs) {
        const rawToken = randomBytes(32).toString('hex');
        await prisma.invite.create({
          data: {
            companyId: company.id,
            restaurantId: null,
            invitedEmail: inv.email,
            tokenHash: hashToken(rawToken),
            role: inv.role,
            invitedByUserId: ownerUser.id,
            expiresAt: inv.expired ? daysAgo(1) : daysFromNow(7),
            consumedAt: inv.consumed ? daysAgo(2) : null,
          },
        });
        totalInvites++;
      }

      // Billing: Subscription + Invoices + PaymentMethod + BillingEvents
      const plan = planByKey.get(def.planKey)!;
      const subscription = await prisma.subscription.create({
        data: {
          companyId: company.id,
          planId: plan.id,
          provider: def.paymentProvider,
          providerCustomerId: def.subStatus === 'TRIALING' ? null : `cus_demo_${def.slug}`,
          providerSubscriptionId: def.subStatus === 'TRIALING' ? null : `sub_demo_${def.slug}`,
          status: def.subStatus,
          currentPeriodStart: daysAgo(15),
          currentPeriodEnd: daysFromNow(15),
          trialEndsAt: def.subStatus === 'TRIALING' ? daysFromNow(14) : null,
          cancelAtPeriodEnd: false,
        },
      });

      const invoiceStatuses: Array<'PAID' | 'PENDING' | 'FAILED'> = ['PAID', 'PAID', def.subStatus === 'PAST_DUE' ? 'FAILED' : 'PENDING'];
      for (const [idx, status] of invoiceStatuses.entries()) {
        await prisma.invoice.create({
          data: {
            subscriptionId: subscription.id,
            companyId: company.id,
            provider: def.paymentProvider,
            providerInvoiceId: `inv_demo_${def.slug}_${idx}`,
            amount: plan.priceAmount,
            currency: plan.currency,
            status,
            issuedAt: daysAgo(30 - idx * 15),
            paidAt: status === 'PAID' ? daysAgo(29 - idx * 15) : null,
          },
        });
        totalInvoices++;
      }

      await prisma.paymentMethod.create({
        data: {
          companyId: company.id,
          provider: def.paymentProvider,
          providerPaymentMethodId: `pm_demo_${def.slug}`,
          brand: def.paymentProvider === 'STRIPE' ? 'visa' : 'mastercard',
          last4: '4242',
          isDefault: true,
        },
      });

      for (let i = 0; i < 2; i++) {
        await prisma.billingEvent.create({
          data: {
            provider: def.paymentProvider,
            providerEventId: `evt_demo_${def.slug}_${i}`,
            type: i === 0 ? 'customer.subscription.updated' : 'invoice.paid',
            payloadRaw: { demo: true, companySlug: def.slug, sequence: i },
            processedAt: daysAgo(5 - i),
            companyId: company.id,
          },
        });
        totalBillingEvents++;
      }

      // Restaurants
      for (const [rIndex, rDef] of def.restaurantNames.entries()) {
        const restaurant = await prisma.restaurant.create({
          data: {
            companyId: company.id,
            name: rDef.name,
            address: `${100 + rIndex} Demo Street`,
            timezone: rDef.timezone,
            deviceAuthRequired: rDef.deviceAuthRequired,
          },
        });
        totalRestaurants++;

        await prisma.auditLog.create({
          data: {
            companyId: company.id,
            restaurantId: restaurant.id,
            actorUserId: ownerUser.id,
            action: 'restaurant.created',
            entityType: 'Restaurant',
            entityId: restaurant.id,
            metadata: { name: rDef.name },
          },
        });
        totalAuditLogs++;

        // Restaurant-scope policy override for the first restaurant of each company only
        let restaurantPolicySnapshot: DemoPolicy = companyPolicyDef;
        if (rIndex === 0) {
          const overrideDef: DemoPolicy = {
            roundingIncrementMinutes: 5,
            roundingDirection: RoundingDirection.UP,
            gracePeriodMinutes: 0,
            autoDeductBreakMinutes: 20,
            autoDeductBreakThresholdMinutes: 300,
          };
          await prisma.payrollAdjustmentPolicy.create({
            data: {
              scope: 'RESTAURANT',
              companyId: company.id,
              restaurantId: restaurant.id,
              ...overrideDef,
            },
          });
          totalPolicies++;
          restaurantPolicySnapshot = overrideDef;
        }

        // Manager assignment (rotate through available manager users)
        const manager = managerUsers[rIndex % managerUsers.length];
        await prisma.restaurantManager.create({
          data: { userId: manager.id, restaurantId: restaurant.id, companyId: company.id },
        });

        // Devices
        const deviceCount = 1 + (rIndex % 2);
        const devices = [];
        for (let d = 0; d < deviceCount; d++) {
          const device = await prisma.device.create({
            data: {
              restaurantId: restaurant.id,
              companyId: company.id,
              secretHash: hashSecret(randomBytes(32).toString('hex')),
              currentTokenId: randomUUID(),
              lastSeenAt: daysAgo(1),
            },
          });
          devices.push(device);
          totalDevices++;
        }

        // Enrollment codes: unconsumed, consumed, expired
        await prisma.deviceEnrollmentCode.create({
          data: { restaurantId: restaurant.id, companyId: company.id, code: generateSixDigitCode(), expiresAt: daysFromNow(1), consumedAt: null },
        });
        await prisma.deviceEnrollmentCode.create({
          data: { restaurantId: restaurant.id, companyId: company.id, code: generateSixDigitCode(), expiresAt: daysAgo(1), consumedAt: daysAgo(2) },
        });
        await prisma.deviceEnrollmentCode.create({
          data: { restaurantId: restaurant.id, companyId: company.id, code: generateSixDigitCode(), expiresAt: daysAgo(1), consumedAt: null },
        });
        totalEnrollmentCodes += 3;

        // Staff
        const staffCount = 5 + (rIndex % 4);
        for (let s = 0; s < staffCount; s++) {
          const staffPinHash = s === 0 ? pinHashDefault : await bcrypt.hash(String(1000 + rIndex * 100 + s), PIN_BCRYPT_COST);
          const staff = await prisma.staff.create({
            data: {
              restaurantId: restaurant.id,
              companyId: company.id,
              name: `Demo Staff ${rIndex + 1}-${s + 1}`,
              pinHash: staffPinHash,
              weeklyHourCap: s % 3 === 0 ? 40 : null,
              employmentDetails:
                s % 2 === 0 ? { title: s === 0 ? 'Shift Lead' : 'Server', hourlyRateDisplay: '$18.50' } : Prisma.JsonNull,
            },
          });
          totalStaff++;

          // Shifts: past (with matching TimeLogs) + upcoming
          const pastShiftDays = [6, 4, 2, 1];
          const upcomingShiftDays = [1, 3];

          const pastShifts = [];
          for (const dayOffset of pastShiftDays) {
            const startTime = atHour(daysAgo(dayOffset), 9, 0);
            const endTime = atHour(daysAgo(dayOffset), 17, 0);
            const shift = await prisma.shift.create({
              data: {
                restaurantId: restaurant.id,
                companyId: company.id,
                staffId: staff.id,
                startTime,
                endTime,
                source: dayOffset === 6 ? 'AI_GENERATED' : 'MANUAL',
                publishedAt: new Date(),
              },
            });
            pastShifts.push(shift);
            totalShifts++;
          }

          for (const dayOffset of upcomingShiftDays) {
            const startTime = atHour(daysFromNow(dayOffset), 9, 0);
            const endTime = atHour(daysFromNow(dayOffset), 17, 0);
            await prisma.shift.create({
              data: {
                restaurantId: restaurant.id,
                companyId: company.id,
                staffId: staff.id,
                startTime,
                endTime,
                source: 'MANUAL',
                publishedAt: new Date(),
              },
            });
            totalShifts++;
          }

          // One additional draft (unpublished, AI_GENERATED) shift per staff member
          const draftBatchId = randomUUID();
          await prisma.shift.create({
            data: {
              restaurantId: restaurant.id,
              companyId: company.id,
              staffId: staff.id,
              startTime: atHour(daysFromNow(5), 9, 0),
              endTime: atHour(daysFromNow(5), 17, 0),
              source: 'AI_GENERATED',
              draftBatchId,
              publishedAt: null,
            },
          });
          totalShifts++;

          // TimeLogs tied to past shifts, mixed scenarios
          for (const [idx, shift] of pastShifts.entries()) {
            if (idx === 0) {
              // Fully completed, explicit break, policy applied
              const clockInAt = new Date(shift.startTime.getTime() + 2 * 60_000);
              const clockOutAt = new Date(shift.endTime.getTime() + 6 * 60_000);
              const breakStartAt = new Date(clockInAt.getTime() + 4 * 60 * 60_000);
              const breakEndAt = new Date(breakStartAt.getTime() + 30 * 60_000);
              const { breakMinutes, paidMinutes } = computeDemoPaidMinutes(
                clockInAt,
                clockOutAt,
                [{ breakStartAt, breakEndAt }],
                restaurantPolicySnapshot,
              );
              await prisma.timeLog.create({
                data: {
                  restaurantId: restaurant.id,
                  companyId: company.id,
                  staffId: staff.id,
                  clockInAt,
                  clockOutAt,
                  breaks: { create: [{ breakStartAt, breakEndAt }] },
                  breakMinutes,
                  paidMinutes,
                  adjustmentPolicySnapshot: restaurantPolicySnapshot as unknown as object,
                  deviceId: devices[0]?.id ?? null,
                },
              });
              totalTimeLogs++;
            } else if (idx === 1) {
              // Fully completed, no explicit break, auto-deduct fallback fires
              const clockInAt = new Date(shift.startTime.getTime());
              const clockOutAt = new Date(shift.endTime.getTime());
              const { breakMinutes, paidMinutes } = computeDemoPaidMinutes(clockInAt, clockOutAt, [], restaurantPolicySnapshot);
              await prisma.timeLog.create({
                data: {
                  restaurantId: restaurant.id,
                  companyId: company.id,
                  staffId: staff.id,
                  clockInAt,
                  clockOutAt,
                  breakMinutes,
                  paidMinutes,
                  adjustmentPolicySnapshot: restaurantPolicySnapshot as unknown as object,
                  deviceId: devices[0]?.id ?? null,
                },
              });
              totalTimeLogs++;
            } else if (idx === 2) {
              // Abandoned shift, auto-closed by the §8.4 safety net
              const clockInAt = new Date(shift.startTime.getTime());
              const autoClosedAt = new Date(shift.startTime.getTime() + 16 * 60 * 60_000);
              const { breakMinutes, paidMinutes } = computeDemoPaidMinutes(clockInAt, autoClosedAt, [], restaurantPolicySnapshot);
              await prisma.timeLog.create({
                data: {
                  restaurantId: restaurant.id,
                  companyId: company.id,
                  staffId: staff.id,
                  clockInAt,
                  clockOutAt: autoClosedAt,
                  breakMinutes,
                  paidMinutes,
                  adjustmentPolicySnapshot: restaurantPolicySnapshot as unknown as object,
                  deviceId: devices[0]?.id ?? null,
                  abandonedAlertSentAt: new Date(shift.startTime.getTime() + 12 * 60 * 60_000),
                  autoClosedAt,
                },
              });
              totalTimeLogs++;
            } else {
              // Currently clocked-in (most recent past shift), no clockOutAt yet
              const clockInAt = new Date(shift.startTime.getTime());
              await prisma.timeLog.create({
                data: {
                  restaurantId: restaurant.id,
                  companyId: company.id,
                  staffId: staff.id,
                  clockInAt,
                  clockOutAt: null,
                  breakMinutes: null,
                  paidMinutes: null,
                  adjustmentPolicySnapshot: Prisma.JsonNull,
                  deviceId: devices[0]?.id ?? null,
                },
              });
              totalTimeLogs++;
            }
          }
        }
      }

      void companyPolicy;
    }

    console.log('Demo data seeded:');
    console.log(`  Companies: ${companyDefs.length}`);
    console.log(`  Restaurants: ${totalRestaurants}`);
    console.log(`  Staff: ${totalStaff}`);
    console.log(`  Shifts: ${totalShifts}`);
    console.log(`  TimeLogs: ${totalTimeLogs}`);
    console.log(`  Devices: ${totalDevices}`);
    console.log(`  DeviceEnrollmentCodes: ${totalEnrollmentCodes}`);
    console.log(`  PayrollAdjustmentPolicies: ${totalPolicies}`);
    console.log(`  CompanyFeatureFlags: ${totalFlags}`);
    console.log(`  Invites: ${totalInvites}`);
    console.log(`  Invoices: ${totalInvoices}`);
    console.log(`  BillingEvents: ${totalBillingEvents}`);
    console.log(`  AuditLogs: ${totalAuditLogs}`);
    console.log(`Demo login password for all seeded Users: ${DEMO_PASSWORD}`);
    console.log(`Demo PIN for the first staff member of each restaurant: ${DEMO_PIN}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
