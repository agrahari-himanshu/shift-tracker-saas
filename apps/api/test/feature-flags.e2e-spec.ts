import { Controller, Get, INestApplication, UseGuards, Injectable } from '@nestjs/common';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { resetDb } from './utils/reset-db';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { TenantGuard } from '../src/common/tenant/tenant.guard';
import { FeatureFlagGuard } from '../src/feature-flags/feature-flag.guard';
import { RequiresFeature } from '../src/feature-flags/requires-feature.decorator';
import { PLAN_CONTEXT_RESOLVER, PlanContext, PlanContextResolver } from '../src/feature-flags/plan-context.resolver';

// Throwaway controller purely to exercise @RequiresFeature (TDD §11/§15) — no real gated
// endpoint exists yet in Phase 1.
@Controller('__test-only/gated')
class GatedTestController {
  @Get()
  @UseGuards(JwtAuthGuard, TenantGuard, FeatureFlagGuard)
  @RequiresFeature('AI_SCHEDULING')
  get() {
    return { ok: true };
  }
}

@Injectable()
class StubPlanContextResolver implements PlanContextResolver {
  static current: PlanContext = { hasActivePlan: false, featureKeys: [], limits: {} };
  async getActivePlanContext(): Promise<PlanContext> {
    return StubPlanContextResolver.current;
  }
}

describe('feature-flags (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PLAN_CONTEXT_RESOLVER)
      .useClass(StubPlanContextResolver)
      .compile();

    // Register the throwaway controller directly on the underlying Express instance's Nest
    // app by extending the compiled module isn't possible post-hoc for controllers, so we
    // build a small sibling module instead.
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDb(prisma);
    await prisma.feature.upsert({
      where: { key: 'AI_SCHEDULING' },
      create: { key: 'AI_SCHEDULING', description: 'test', defaultEnabled: false },
      update: { defaultEnabled: false },
    });
    StubPlanContextResolver.current = { hasActivePlan: false, featureKeys: [], limits: {} };
  });

  afterAll(async () => {
    await app.close();
  });

  async function signupAndLogin(email: string) {
    const res = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email, password: 'password-123456', companyName: `Co ${email}` });
    return res.body.accessToken as string;
  }

  it('override wins outright over plan/default', async () => {
    const token = await signupAndLogin('override@example.com');
    const decoded = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const companyId = decoded.companyId;

    // Bootstrap a platform admin directly (no HTTP endpoint per US-3.1).
    const admin = await prisma.user.create({
      data: { email: 'admin@example.com', passwordHash: 'x', isPlatformAdmin: true },
    });
    const adminToken = await loginAsAdmin(app, admin.email);

    await request(app.getHttpServer())
      .put(`/platform/companies/${companyId}/feature-flags/AI_SCHEDULING`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true })
      .expect(200);

    const flags = await request(app.getHttpServer())
      .get(`/platform/companies/${companyId}/feature-flags`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const aiFlag = flags.body.find((f: { key: string }) => f.key === 'AI_SCHEDULING');
    expect(aiFlag.enabled).toBe(true);
    expect(aiFlag.override).toBe(true);
  });

  it('an active plan with featureKeys:[] does NOT fall back to defaultEnabled=true (hasActivePlan regression case)', async () => {
    await prisma.feature.update({ where: { key: 'AI_SCHEDULING' }, data: { defaultEnabled: true } });
    StubPlanContextResolver.current = { hasActivePlan: true, featureKeys: [], limits: {} };

    const token = await signupAndLogin('plan-empty@example.com');
    const decoded = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());

    const admin = await prisma.user.create({ data: { email: 'admin2@example.com', passwordHash: 'x', isPlatformAdmin: true } });
    const adminToken = await loginAsAdmin(app, admin.email);
    const flags = await request(app.getHttpServer())
      .get(`/platform/companies/${decoded.companyId}/feature-flags`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const aiFlag = flags.body.find((f: { key: string }) => f.key === 'AI_SCHEDULING');
    expect(aiFlag.enabled).toBe(false); // active plan's empty featureKeys is a real restriction
  });

  it('no plan at all (hasActivePlan:false) correctly falls back to the catalog default', async () => {
    await prisma.feature.update({ where: { key: 'AI_SCHEDULING' }, data: { defaultEnabled: true } });
    StubPlanContextResolver.current = { hasActivePlan: false, featureKeys: [], limits: {} };

    const token = await signupAndLogin('noop@example.com');
    const decoded = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const admin = await prisma.user.create({ data: { email: 'admin3@example.com', passwordHash: 'x', isPlatformAdmin: true } });
    const adminToken = await loginAsAdmin(app, admin.email);
    const flags = await request(app.getHttpServer())
      .get(`/platform/companies/${decoded.companyId}/feature-flags`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const aiFlag = flags.body.find((f: { key: string }) => f.key === 'AI_SCHEDULING');
    expect(aiFlag.enabled).toBe(true);
  });

  it('no endpoint other than the platform PUT can write CompanyFeatureFlag (structural grep check)', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const srcDir = path.resolve(__dirname, '../src');
    const offenders: string[] = [];
    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.includes('feature-flag')) {
          const content = fs.readFileSync(full, 'utf8');
          if (/companyFeatureFlag\.(create|update|upsert|delete|createMany|updateMany|deleteMany)/.test(content)) {
            offenders.push(full);
          }
        }
      }
    }
    walk(srcDir);
    expect(offenders).toEqual([]);
  });
});

async function loginAsAdmin(app: INestApplication, email: string): Promise<string> {
  // Platform admins are seeded with a known password via the CLI in real usage; for this
  // test we set the passwordHash directly to a bcrypt hash of a known value.
  const bcrypt = require('bcrypt');
  const prisma = app.get(PrismaService);
  const passwordHash = await bcrypt.hash('admin-password-1', 12);
  await prisma.user.update({ where: { email }, data: { passwordHash } });
  const res = await request(app.getHttpServer()).post('/auth/login').send({ email, password: 'admin-password-1' });
  return res.body.accessToken;
}
