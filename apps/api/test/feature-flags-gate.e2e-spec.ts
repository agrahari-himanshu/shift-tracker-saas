import { Controller, Get, INestApplication, Module, UseGuards, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { resetDb } from './utils/reset-db';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { TenantGuard } from '../src/common/tenant/tenant.guard';
import { FeatureFlagGuard } from '../src/feature-flags/feature-flag.guard';
import { RequiresFeature } from '../src/feature-flags/requires-feature.decorator';
import { FeatureFlagsModule } from '../src/feature-flags/feature-flags.module';
import { AuthModule } from '../src/auth/auth.module';

// TDD §11/§15 — a throwaway controller exercised only by this e2e spec, since Phase 1 has no
// real endpoint to attach @RequiresFeature to yet.
@Controller('__test-only/gated')
class GatedTestController {
  @Get()
  @UseGuards(JwtAuthGuard, TenantGuard, FeatureFlagGuard)
  @RequiresFeature('AI_SCHEDULING')
  get() {
    return { ok: true };
  }
}

@Module({ imports: [AuthModule, FeatureFlagsModule], controllers: [GatedTestController] })
class GatedTestModule {}

describe('@RequiresFeature gate (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, GatedTestModule] }).compile();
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('is unreachable (403) for a company with the flag off', async () => {
    const signup = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email: 'gate-off@example.com', password: 'password-123456', companyName: 'Gate Off Co' });

    await request(app.getHttpServer())
      .get('/__test-only/gated')
      .set('Authorization', `Bearer ${signup.body.accessToken}`)
      .expect(403);
  });

  it('is reachable once the override is set to true', async () => {
    const signup = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email: 'gate-on@example.com', password: 'password-123456', companyName: 'Gate On Co' });
    const decoded = JSON.parse(Buffer.from(signup.body.accessToken.split('.')[1], 'base64').toString());

    const admin = await prisma.user.create({
      data: { email: 'gate-admin@example.com', passwordHash: 'x', isPlatformAdmin: true },
    });
    const adminToken = await loginAsAdmin(app, admin.email);

    await request(app.getHttpServer())
      .put(`/platform/companies/${decoded.companyId}/feature-flags/AI_SCHEDULING`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true })
      .expect(200);

    await request(app.getHttpServer())
      .get('/__test-only/gated')
      .set('Authorization', `Bearer ${signup.body.accessToken}`)
      .expect(200);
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
