import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { PasswordResetDeliveryPort } from '../notifications/password-reset-delivery.service';

describe('AuthService', () => {
  let service: AuthService;
  let prismaMock: any;
  let jwtService: JwtService;
  let configService: ConfigService;
  let deliveryMock: PasswordResetDeliveryPort;

  beforeEach(() => {
    prismaMock = {
      user: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      passwordResetToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    jwtService = new JwtService({
      secret: 'test-jwt-secret-min-32-characters-long',
      signOptions: { expiresIn: '15m' },
    });

    configService = {
      get: jest.fn((key: string, defaultValue?: any) => {
        const map: Record<string, any> = {
          'jwt.refreshExpiresDays': 7,
          'passwordReset.allowDevPreview': true,
          'passwordReset.expiresMinutes': 15,
        };
        return map[key] ?? defaultValue;
      }),
    } as unknown as ConfigService;

    deliveryMock = {
      sendPasswordReset: jest.fn(async () => ({
        dispatched: false,
        channel: 'development-preview-only' as const,
        note: 'No external provider configured.',
      })),
    };

    service = new AuthService(prismaMock, jwtService, configService, deliveryMock);
  });

  it('rejects public ADMIN registration', async () => {
    await expect(
      service.register({
        fullName: 'Bad Actor',
        email: 'admin@example.com',
        password: 'Password123',
        role: UserRole.ADMIN,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('hashes password with Argon2id on donor registration and emits tokens', async () => {
    prismaMock.user.create.mockImplementation(async ({ data }: any) => ({
      id: 'user-1',
      fullName: data.fullName,
      email: data.email,
      mobile: data.mobile,
      role: data.role,
      active: true,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      profile: { language: 'English' },
      addresses: [],
      _capturedPasswordHash: data.passwordHash,
    }));
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

    const res = await service.register({
      fullName: 'Asha Sharma',
      email: 'asha@example.com',
      mobile: '9876543210',
      password: 'Password123',
    });

    expect(res.user.email).toBe('asha@example.com');
    expect(res.accessToken).toBeDefined();
    expect(res.refreshToken).toBeDefined();
    const createCall = prismaMock.user.create.mock.calls[0][0];
    expect(createCall.data.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await argon2.verify(createCall.data.passwordHash, 'Password123')).toBe(true);
  });

  it('throws ConflictException on duplicate email or mobile', async () => {
    prismaMock.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
    );

    await expect(
      service.register({
        fullName: 'Asha Sharma',
        email: 'asha@example.com',
        password: 'Password123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('revokes token family when a revoked refresh token is reused', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-old',
      userId: 'user-1',
      familyId: 'fam-1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
      user: { id: 'user-1', email: 'asha@example.com', role: UserRole.DONOR, active: true },
    });

    await expect(service.refresh('reused-refresh-token-value-123456')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { familyId: 'fam-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
