import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CompanySuspendedException, InviteExpiredOrConsumedException, LastOwnerCannotBeRemovedException } from '../common/exceptions/domain.exceptions';
import { tenantContextStorage } from '../common/tenant/tenant-context';
import { AuditLogService } from '../audit-log/audit-log.service';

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

  async createInvite(companyId: string, invitedByUserId: string, invitedEmail: string, role: 'OWNER' | 'MANAGER', restaurantId?: string) {
    // Phase-1 narrowing (plan §2.2/US-2.2): the MANAGER branch needs a Restaurant, which
    // doesn't exist until Phase 2 — reject with a clear 400 rather than silently accept.
    if (role !== 'OWNER') {
      throw new BadRequestException(
        'Only OWNER invites are supported in this phase — restaurant-scoped MANAGER invites ship with Phase 2 once Restaurant exists.',
      );
    }
    void restaurantId; // unused this phase, kept for the DTO's forward compatibility

    const raw = generateRawToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

    const invite = await this.prisma.invite.create({
      data: {
        companyId,
        invitedEmail,
        tokenHash: hashToken(raw),
        role: 'OWNER',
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
   * `Invite` IS a tenant-scoped model (§4.1's TENANT_SCOPED_MODELS), so the default
   * `PrismaService` can't look it up by `tokenHash` alone — there's no `companyId` in
   * context yet, by construction, since the caller has no JWT. `tokenHash` is a globally
   * unique 256-bit credential (mirroring `RefreshToken`'s pattern, which is NOT tenant-scoped
   * at all for the same reason), so this one lookup uses a raw query to resolve which company
   * the token belongs to; every subsequent write in this method runs inside that company's
   * tenant context, re-establishing normal fail-closed scoping for everything after.
   */
  async acceptInvite(rawToken: string, password?: string) {
    const tokenHash = hashToken(rawToken);

    const rows = await this.prisma.$queryRaw<
      Array<{ id: string; companyId: string; invitedEmail: string; consumedAt: Date | null; expiresAt: Date }>
    >`SELECT "id", "companyId", "invitedEmail", "consumedAt", "expiresAt" FROM "Invite" WHERE "tokenHash" = ${tokenHash} LIMIT 1`;
    const invite = rows[0];

    if (!invite || invite.consumedAt || invite.expiresAt < new Date()) {
      throw new InviteExpiredOrConsumedException();
    }

    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: invite.companyId } });
    if (company.status === 'SUSPENDED') {
      throw new CompanySuspendedException();
    }

    return tenantContextStorage.run({ companyId: invite.companyId }, async () => {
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
        // `Invite.update` still goes through raw SQL here, same reasoning as the initial
        // token lookup above: even the array form of `$transaction` was observed (empirically,
        // against this Prisma version's tracing/AsyncResource wrapping) to lose the
        // AsyncLocalStorage tenant context for a tenant-scoped model specifically inside
        // `$transaction`, regardless of interactive-vs-array form. `companyId` is already
        // fully validated by this point (looked up + suspension-checked above), so a raw,
        // parameterized `UPDATE` is safe and sidesteps the middleware's ambient-context lookup
        // entirely rather than silently skipping its check.
        const [, membership] = await this.prisma.$transaction([
          this.prisma.user.create({
            data: { id: newUserId, email: invite.invitedEmail, passwordHash, emailVerifiedAt: new Date() },
          }),
          this.prisma.companyMembership.create({
            data: { id: newMembershipId, userId: newUserId, companyId: invite.companyId, role: 'OWNER' },
          }),
          this.prisma.$executeRaw`UPDATE "Invite" SET "consumedAt" = now() WHERE "id" = ${invite.id}`,
        ]);
        await this.recordInviteAcceptedAudit(invite.companyId, membership);
        return { membership, isNewUser: true };
      }

      const [membership] = await this.prisma.$transaction([
        this.prisma.companyMembership.create({
          data: { userId: user.id, companyId: invite.companyId, role: 'OWNER' },
        }),
        this.prisma.$executeRaw`UPDATE "Invite" SET "consumedAt" = now() WHERE "id" = ${invite.id}`,
      ]);
      await this.recordInviteAcceptedAudit(invite.companyId, membership);
      return { membership, isNewUser: false };
    });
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
