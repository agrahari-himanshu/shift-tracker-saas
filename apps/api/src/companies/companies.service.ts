import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CompanySuspendedException, InviteExpiredOrConsumedException, LastOwnerCannotBeRemovedException } from '@shift-tracker/exceptions';
import { tenantContextStorage } from '../common/tenant/tenant-context';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AuthService } from '../auth/auth.service';

const PASSWORD_BCRYPT_COST = 12;
const INVITE_TTL_DAYS = 7;

function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function generateRawToken(): string {
  return randomBytes(32).toString('hex');
}

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly auditLogService: AuditLogService,
    private readonly authService: AuthService,
  ) {}

  /**
   * `Company` is not itself in `TENANT_SCOPED_MODELS` (§4.1) since it IS the tenant, so the
   * default `PrismaService` needs no tenant context to read it directly by id — the
   * cross-tenant "404 not 403" rule is still enforced here by simply not returning another
   * company's row for a caller whose JWT resolved a different `companyId` (checked by the
   * caller comparing route :id against their own JWT-derived companyId before calling this).
   */
  async getById(companyId: string) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException();
    return company;
  }

  async update(companyId: string, name: string) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException();
    return this.prisma.company.update({ where: { id: companyId }, data: { name } });
  }

  /**
   * TDD §6.4/§6.5 — Phase 2's MANAGER invite needs a Restaurant to scope to (Restaurant now
   * exists, so the earlier Phase-1 narrowing that rejected every MANAGER invite is lifted
   * here). A MANAGER invite without a `restaurantId` is simply invalid input (400) — there is
   * nothing to scope the grant to. A `restaurantId` that doesn't belong to this company is
   * treated exactly like any other cross-tenant object reference: 404, existence undisclosed
   * (TDD §4.3), not a 400 — this must not tell the caller "no such restaurant" vs. "not
   * yours."
   */
  async createInvite(companyId: string, invitedByUserId: string, invitedEmail: string, role: 'OWNER' | 'MANAGER', restaurantId?: string) {
    if (role === 'MANAGER') {
      if (!restaurantId) {
        throw new BadRequestException('restaurantId is required for MANAGER invites.');
      }
      const restaurant = await this.prisma.restaurant.findUnique({ where: { id: restaurantId } });
      if (!restaurant || restaurant.companyId !== companyId) {
        throw new NotFoundException();
      }
    }

    const raw = generateRawToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

    const invite = await this.prisma.invite.create({
      data: {
        companyId,
        invitedEmail,
        tokenHash: hashToken(raw),
        role,
        restaurantId: role === 'MANAGER' ? restaurantId : null,
        invitedByUserId,
        expiresAt,
      },
    });

    const link = this.notifications.buildLink('/invites/accept', raw);
    await this.notifications.send('invite', invitedEmail, { link, expiresInHours: INVITE_TTL_DAYS * 24 });

    return invite;
  }

  /**
   * US-2.3 — no auth required; the raw token itself is the credential.
   *
   * `Invite` IS a tenant-scoped model (§4.1's TENANT_SCOPED_MODELS) AND RLS-protected (§4.2) —
   * there's no `companyId` in context yet, by construction, since the caller has no JWT, and
   * (per §4.2's 2026-09-08 "SUPERSEDES" revision note) raw SQL is NOT an RLS bypass from the
   * non-`BYPASSRLS` `shift_tracker_app` role: a `$queryRaw` bootstrap read is subject to the
   * identical RLS policy as the ORM delegate it was meant to route around, and returns zero
   * rows pre-auth exactly like the ORM call would. The actual fix is a second, narrowly-scoped
   * PERMISSIVE FOR SELECT policy on `Invite` (migration `20260908151830_add_rls_bootstrap_lookup_policies`)
   * gated on the `app.bootstrap_invite_token_hash` session variable — set here via
   * `set_config(..., true)` (the parameterized equivalent of `SET LOCAL`, batched with the read
   * in the same transaction so the setting is visible to it) to the exact token hash being
   * looked up, immediately before this one ORM read. That policy only ever admits the single
   * row whose `tokenHash` matches — it never widens visibility beyond this bootstrap lookup.
   * Every subsequent write in this method runs inside `tenantContextStorage.run`, re-establishing
   * normal fail-closed `app.current_company_id`-scoped RLS for everything after.
   */
  async acceptInvite(rawToken: string, password?: string) {
    const tokenHash = hashToken(rawToken);

    // NOTE: this must be `$queryRaw`, not the `prisma.invite` ORM delegate — the delegate
    // also passes through `tenantScopingMiddleware` (an app-level, JS-only guard that throws
    // unconditionally when there's no companyId in AsyncLocalStorage context, independent of
    // and in addition to Postgres RLS). Raw queries bypass that JS middleware entirely while
    // remaining fully subject to RLS, which is what the `set_config` call + the new
    // `invite_bootstrap_lookup` policy are actually gating.
    const [, rows] = await this.prisma.$transaction([
      this.prisma.$executeRaw`SELECT set_config('app.bootstrap_invite_token_hash', ${tokenHash}, true)`,
      this.prisma.$queryRaw<
        Array<{
          id: string;
          companyId: string;
          restaurantId: string | null;
          invitedEmail: string;
          role: 'OWNER' | 'MANAGER';
          consumedAt: Date | null;
          expiresAt: Date;
        }>
      >`SELECT "id", "companyId", "restaurantId", "invitedEmail", "role", "consumedAt", "expiresAt" FROM "Invite" WHERE "tokenHash" = ${tokenHash} LIMIT 1`,
    ]);
    const invite = rows[0];

    if (!invite || invite.consumedAt || invite.expiresAt < new Date()) {
      throw new InviteExpiredOrConsumedException();
    }

    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: invite.companyId } });
    if (company.status === 'SUSPENDED') {
      throw new CompanySuspendedException();
    }

    const result = await tenantContextStorage.run({ companyId: invite.companyId }, async () => {
      const user = await this.prisma.user.findUnique({ where: { email: invite.invitedEmail } });

      if (!user) {
        if (!password) {
          throw new BadRequestException('A password is required to create a new account.');
        }
        const passwordHash = await bcrypt.hash(password, PASSWORD_BCRYPT_COST);
        // Interactive (`$transaction(async tx => ...)`) transactions invoke their callback
        // outside the continuation AsyncLocalStorage otherwise propagates through — each `tx.*`
        // call independently loses the tenant context set just above, even when re-asserted
        // synchronously at the top of the callback. The array form of `$transaction` avoids
        // this: every operation is built via the ordinary top-level `this.prisma.*` calls
        // (same call sites that already work correctly elsewhere), just batched atomically.
        // IDs are generated client-side so the membership row can reference the new user
        // without needing the interactive form's per-step result access.
        const newUserId = randomUUID();
        const newMembershipId = randomUUID();
        const newManagerId = randomUUID();
        const isManagerInvite = invite.role === 'MANAGER' && Boolean(invite.restaurantId);

        // `Invite.update` still goes through raw SQL here, same reasoning as the initial
        // token lookup above: even the array form of `$transaction` was observed (empirically,
        // against this Prisma version's tracing/AsyncResource wrapping) to lose the
        // AsyncLocalStorage tenant context for a tenant-scoped model specifically inside
        // `$transaction`, regardless of interactive-vs-array form. `companyId` is already
        // fully validated by this point (looked up + suspension-checked above), so a raw,
        // parameterized `UPDATE` is safe and sidesteps the middleware's ambient-context lookup
        // entirely rather than silently skipping its check.
        // `set_config` runs FIRST (not just before the raw UPDATE): array-form `$transaction`
        // executes its elements in order within one Postgres transaction, and every
        // RLS-protected op in this batch (including `restaurantManager.create` below) needs
        // `app.current_company_id` set before it runs, not only the raw Invite update.
        const ops: unknown[] = [
          this.prisma.$executeRaw`SELECT set_config('app.current_company_id', ${invite.companyId}, true)`,
          this.prisma.user.create({
            data: { id: newUserId, email: invite.invitedEmail, passwordHash, emailVerifiedAt: new Date() },
          }),
          this.prisma.companyMembership.create({
            data: { id: newMembershipId, userId: newUserId, companyId: invite.companyId, role: invite.role },
          }),
        ];
        if (isManagerInvite) {
          ops.push(
            this.prisma.restaurantManager.create({
              data: { id: newManagerId, userId: newUserId, restaurantId: invite.restaurantId!, companyId: invite.companyId },
            }),
          );
        }
        ops.push(this.prisma.$executeRaw`UPDATE "Invite" SET "consumedAt" = now() WHERE "id" = ${invite.id}`);

        const results = (await this.prisma.$transaction(ops as [])) as unknown[];
        const membership = results[2] as { id: string; userId: string; companyId: string; role: string };
        await this.recordInviteAcceptedAudit(invite.companyId, membership);
        if (isManagerInvite) {
          const manager = results[3] as { id: string; userId: string; restaurantId: string };
          await this.recordManagerAssignedAudit(invite.companyId, membership.userId, manager);
        }
        return { membership, isNewUser: true };
      }

      // Existing user: they may already hold a CompanyMembership for this company (e.g. a
      // MANAGER accepting a second restaurant-scoped invite into the same company) —
      // `@@unique([userId, companyId])` means creating a second row would throw, so this is a
      // genuine "grant already exists, just add the new restaurant scope" case, not an error.
      const existingMembership = await this.prisma.companyMembership.findUnique({
        where: { userId_companyId: { userId: user.id, companyId: invite.companyId } },
      });

      const membershipId = randomUUID();
      const managerId = randomUUID();
      const isManagerInvite = invite.role === 'MANAGER' && Boolean(invite.restaurantId);

      // `set_config` runs first, same reasoning as the new-user branch above — every
      // RLS-protected op in this batch needs `app.current_company_id` set before it runs.
      const ops: unknown[] = [
        this.prisma.$executeRaw`SELECT set_config('app.current_company_id', ${invite.companyId}, true)`,
      ];
      if (!existingMembership) {
        ops.push(
          this.prisma.companyMembership.create({
            data: { id: membershipId, userId: user.id, companyId: invite.companyId, role: invite.role },
          }),
        );
      }
      if (isManagerInvite) {
        ops.push(
          this.prisma.restaurantManager.create({
            data: { id: managerId, userId: user.id, restaurantId: invite.restaurantId!, companyId: invite.companyId },
          }),
        );
      }
      ops.push(this.prisma.$executeRaw`UPDATE "Invite" SET "consumedAt" = now() WHERE "id" = ${invite.id}`);

      const results = (await this.prisma.$transaction(ops as [])) as unknown[];
      const membership = existingMembership ?? (results[1] as { id: string; userId: string; companyId: string; role: string });
      if (!existingMembership) {
        await this.recordInviteAcceptedAudit(invite.companyId, membership);
      }
      if (isManagerInvite) {
        const manager = results[existingMembership ? 1 : 2] as { id: string; userId: string; restaurantId: string };
        await this.recordManagerAssignedAudit(invite.companyId, user.id, manager);
      }
      return { membership, isNewUser: false };
    });

    const { accessToken, expiresIn } = await this.authService.issueAccessTokenForMembership({
      userId: result.membership.userId,
      companyId: invite.companyId,
      role: result.membership.role,
    });

    return { ...result, accessToken, expiresIn };
  }

  // TDD §6.4 point 3 — granting access via invite-accept is audited even though the caller is
  // unauthenticated (no req.user for AuditLogInterceptor to read); the actor is the user who
  // just received the membership.
  private async recordInviteAcceptedAudit(companyId: string, membership: { id: string; userId: string }) {
    await this.auditLogService.record({
      companyId,
      actorUserId: membership.userId,
      action: 'company_membership.created_via_invite',
      entityType: 'CompanyMembership',
      entityId: membership.id,
    });
  }

  // Same unauthenticated-actor reasoning as `recordInviteAcceptedAudit` above — a MANAGER
  // invite acceptance also grants a RestaurantManager row, which is itself an audited model
  // (TDD §13.3), and there's no req.user here for AuditLogInterceptor to key off of.
  private async recordManagerAssignedAudit(companyId: string, actorUserId: string, manager: { id: string; restaurantId: string }) {
    await this.auditLogService.record({
      companyId,
      restaurantId: manager.restaurantId,
      actorUserId,
      action: 'RestaurantManager.created',
      entityType: 'RestaurantManager',
      entityId: manager.id,
    });
  }

  /** US-2.4 — blocks removing the last remaining OWNER membership. */
  async removeMember(companyId: string, membershipId: string) {
    const membership = await this.prisma.companyMembership.findFirst({ where: { id: membershipId, companyId } });
    if (!membership) throw new NotFoundException();

    const ownerCount = await this.prisma.companyMembership.count({ where: { companyId, role: 'OWNER' } });
    if (ownerCount <= 1) {
      throw new LastOwnerCannotBeRemovedException();
    }

    await this.prisma.companyMembership.delete({ where: { id: membershipId } });
  }

  /**
   * US-2.5 — OWNER branch only this phase (no Restaurant/RestaurantManager exist yet).
   * TODO(Phase 2): add the MANAGER branch that additionally filters by
   * `restaurantId IN (their RestaurantManager rows)` per TDD §5's audit-log row.
   */
  async listAuditLog(companyId: string, page: number, pageSize: number) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where: { companyId } }),
    ]);
    return { items, total, page, pageSize };
  }

  /**
   * Lists company members (CompanyMembership rows) with their associated user emails.
   * OWNER branch only this phase.
   */
  async listMembers(companyId: string, page: number, pageSize: number) {
    const [memberships, total] = await this.prisma.$transaction([
      this.prisma.companyMembership.findMany({
        where: { companyId },
        include: { user: { select: { email: true } } },
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.companyMembership.count({ where: { companyId } }),
    ]);

    // Map memberships to include email from the related user
    const items = memberships.map((membership) => ({
      id: membership.id,
      userId: membership.userId,
      companyId: membership.companyId,
      role: membership.role,
      email: membership.user.email,
      createdAt: membership.createdAt,
    }));

    return { items, total, page, pageSize };
  }
}
