import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

function createInMemoryPrismaMock() {
  const users: any[] = [];
  const profiles: any[] = [];
  const refreshTokens: any[] = [];
  const resetTokens: any[] = [];

  const attachRelations = (u: any, select?: any) => {
    const full = {
      ...u,
      profile: profiles.find((p) => p.userId === u.id) ?? null,
      addresses: [],
    };
    if (select && !select.passwordHash) {
      const { passwordHash: _ignored, ...rest } = full;
      return rest;
    }
    return full;
  };

  const prisma: any = {
    checkConnection: async () => ({ connected: true, latencyMs: 1 }),
    user: {
      create: async ({ data, select }: any) => {
        if (users.some((u) => u.email === data.email || (data.mobile && u.mobile === data.mobile))) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        const now = new Date();
        const user = {
          id: randomUUID(),
          fullName: data.fullName,
          email: data.email,
          mobile: data.mobile ?? null,
          passwordHash: data.passwordHash,
          role: data.role ?? UserRole.DONOR,
          active: true,
          emailVerified: false,
          createdAt: now,
          updatedAt: now,
        };
        users.push(user);
        if (data.profile?.create) {
          profiles.push({
            id: randomUUID(),
            userId: user.id,
            profileImage: null,
            city: null,
            village: null,
            pincode: null,
            bloodGroup: null,
            language: data.profile.create.language ?? 'English',
            about: null,
            createdAt: now,
            updatedAt: now,
          });
        }
        return attachRelations(user, select);
      },
      findFirst: async ({ where, select }: any) => {
        const match = users.find((u) =>
          where.OR.some((cond: any) =>
            (cond.email && u.email === cond.email) || (cond.mobile && u.mobile === cond.mobile),
          ),
        );
        return match ? attachRelations(match, select) : null;
      },
      findUnique: async ({ where, select }: any) => {
        const match = users.find((u) => u.id === where.id);
        return match ? attachRelations(match, select) : null;
      },
      findUniqueOrThrow: async ({ where, select }: any) => {
        const match = users.find((u) => u.id === where.id);
        if (!match) throw new Error('Not found');
        return attachRelations(match, select);
      },
      update: async ({ where, data, select }: any) => {
        const user = users.find((u) => u.id === where.id);
        if (!user) throw new Error('Not found');
        if (data.mobile && users.some((u) => u.id !== where.id && u.mobile === data.mobile)) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        Object.assign(user, data, { updatedAt: new Date() });
        return attachRelations(user, select);
      },
    },
    userProfile: {
      upsert: async ({ where, create, update }: any) => {
        let profile = profiles.find((p) => p.userId === where.userId);
        if (!profile) {
          profile = { id: randomUUID(), ...create, createdAt: new Date(), updatedAt: new Date() };
          profiles.push(profile);
        } else {
          Object.assign(profile, update, { updatedAt: new Date() });
        }
        return profile;
      },
    },
    refreshToken: {
      create: async ({ data, select }: any) => {
        const record = {
          id: randomUUID(),
          ...data,
          revokedAt: null,
          replacedByTokenId: null,
          createdAt: new Date(),
        };
        refreshTokens.push(record);
        return record;
      },
      findUnique: async ({ where, include }: any) => {
        const record = refreshTokens.find((t) => t.tokenHash === where.tokenHash);
        if (!record) return null;
        if (include?.user) {
          const user = users.find((u) => u.id === record.userId);
          return { ...record, user: user ? attachRelations(user, include.user.select) : null };
        }
        return record;
      },
      update: async ({ where, data, select }: any) => {
        const record = refreshTokens.find((t) => t.id === where.id);
        Object.assign(record, data);
        return record;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const t of refreshTokens) {
          const matchesUser = !where.userId || t.userId === where.userId;
          const matchesFamily = !where.familyId || t.familyId === where.familyId;
          const matchesHash = !where.tokenHash || t.tokenHash === where.tokenHash;
          const matchesRevoked = where.revokedAt === undefined || t.revokedAt === where.revokedAt;
          if (matchesUser && matchesFamily && matchesHash && matchesRevoked) {
            Object.assign(t, data);
            count++;
          }
        }
        return { count };
      },
    },
    passwordResetToken: {
      create: async ({ data, select }: any) => {
        const record = { id: randomUUID(), ...data, usedAt: null, createdAt: new Date() };
        resetTokens.push(record);
        return record;
      },
      findUnique: async ({ where, include }: any) => {
        const record = resetTokens.find((t) => t.tokenHash === where.tokenHash);
        if (!record) return null;
        if (include?.user) {
          const user = users.find((u) => u.id === record.userId);
          return { ...record, user };
        }
        return record;
      },
      update: async ({ where, data, select }: any) => {
        const record = resetTokens.find((t) => t.id === where.id);
        Object.assign(record, data);
        return record;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const t of resetTokens) {
          if (t.userId === where.userId && (where.usedAt === undefined || t.usedAt === where.usedAt)) {
            Object.assign(t, data);
            count++;
          }
        }
        return { count };
      },
    },
    $transaction: async (cb: (tx: any) => Promise<any>) => cb(prisma),
  };

  return prisma;
}

describe('Auth & Users RBAC (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.NODE_ENV = 'development';
    process.env.ALLOW_DEV_RESET_TOKEN_PREVIEW = 'true';
    process.env.JWT_ACCESS_SECRET = 'e2e-test-jwt-access-secret-min-32-chars';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(createInMemoryPrismaMock())
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects invalid registration inputs and public ADMIN role', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ fullName: 'Test', email: 'not-an-email', password: 'Password123' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ fullName: 'Test', email: 'weak@example.com', password: 'weak' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Admin Attempt',
        email: 'admin@example.com',
        password: 'Password123',
        role: 'ADMIN',
      })
      .expect(403);
  });

  it('completes register, duplicate check, login, RBAC, profile update, refresh rotation/reuse, logout, and password reset', async () => {
    // 1. Register valid donor
    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Mahipal Singh',
        email: 'mahipal@example.com',
        mobile: '9876543210',
        password: 'Password123',
      })
      .expect(201);

    expect(registerRes.body.user.email).toBe('mahipal@example.com');
    expect(registerRes.body.user.passwordHash).toBeUndefined();
    const firstRefresh = registerRes.body.refreshToken;

    // 2. Duplicate email
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Duplicate User',
        email: 'mahipal@example.com',
        password: 'Password123',
      })
      .expect(409);

    // 3. Invalid login rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahipal@example.com', password: 'WrongPassword1' })
      .expect(401);

    // 4. Valid login
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: '9876543210', password: 'Password123' })
      .expect(200);

    const accessToken = loginRes.body.accessToken;
    const refreshToken = loginRes.body.refreshToken;

    // 5. Protected endpoint without token -> 401
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);

    // 6. Unauthorized role route -> 403
    await request(app.getHttpServer())
      .get('/api/v1/users/admin-check')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    // 7. Profile get & update
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        city: 'Jaipur',
        pincode: '302001',
        language: 'Hindi',
        bloodGroup: 'O+',
      })
      .expect(200);

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(meRes.body.profile.city).toBe('Jaipur');
    expect(meRes.body.profile.pincode).toBe('302001');

    // 8. Refresh token rotation + reuse detection
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    const rotatedRefresh = refreshRes.body.refreshToken;
    expect(rotatedRefresh).not.toBe(refreshToken);

    // Reusing old revoked refresh token must fail AND revoke the rotated family token
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotatedRefresh })
      .expect(401);

    // 9. Logout revokes session
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .send({ refreshToken: firstRefresh })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh })
      .expect(401);

    // 10. Forgot password & reset password
    const forgotRes = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: 'mahipal@example.com' })
      .expect(200);
    expect(forgotRes.body.externalDeliveryConfigured).toBe(false);
    expect(forgotRes.body.devOnlyResetToken).toBeDefined();

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        token: forgotRes.body.devOnlyResetToken,
        newPassword: 'NewPassword456',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahipal@example.com', password: 'Password123' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahipal@example.com', password: 'NewPassword456' })
      .expect(200);
  });
});
