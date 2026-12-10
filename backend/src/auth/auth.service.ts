import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { PasswordResetDeliveryPort } from '../notifications/password-reset-delivery.service';
import { safeUserSelect } from '../users/users.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { JwtAccessPayload } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly resetDelivery: PasswordResetDeliveryPort,
  ) {}

  async register(dto: RegisterDto) {
    if (dto.role === UserRole.ADMIN) {
      throw new ForbiddenException(
        'Administrator accounts cannot be created through public registration.',
      );
    }

    const assignedRole = dto.role ?? UserRole.DONOR;
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedMobile = dto.mobile?.trim() || null;

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    try {
      const createdUser = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            fullName: dto.fullName.trim(),
            email: normalizedEmail,
            mobile: normalizedMobile,
            passwordHash,
            role: assignedRole,
            profile: {
              create: {
                language: 'English',
              },
            },
          },
          select: safeUserSelect,
        });

        return user;
      });

      const tokens = await this.issueSessionTokens(
        createdUser.id,
        createdUser.email,
        createdUser.role,
      );

      return {
        user: createdUser,
        ...tokens,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email or mobile number already exists.',
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const identifier = dto.identifier.trim();
    const normalizedEmail = identifier.toLowerCase();

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { mobile: identifier }],
      },
      select: {
        ...safeUserSelect,
        passwordHash: true,
      },
    });

    if (!user || !user.active) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;
    const tokens = await this.issueSessionTokens(
      safeUser.id,
      safeUser.email,
      safeUser.role,
    );

    return {
      user: safeUser,
      ...tokens,
    };
  }

  async refresh(rawRefreshToken: string) {
    const tokenHash = this.hashToken(rawRefreshToken);

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: safeUserSelect,
        },
      },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    // Reuse detection: if a revoked token is presented again, revoke its entire family.
    if (storedToken.revokedAt !== null) {
      this.logger.warn(
        `Refresh token reuse detected for userId=${storedToken.userId}, familyId=${storedToken.familyId}`,
      );
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected. Please sign in again.',
      );
    }

    if (storedToken.expiresAt <= new Date() || !storedToken.user.active) {
      await this.prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh session has expired.');
    }

    const nextTokens = await this.rotateRefreshToken(
      storedToken.id,
      storedToken.familyId,
      storedToken.user.id,
      storedToken.user.email,
      storedToken.user.role,
    );

    return {
      user: storedToken.user,
      ...nextTokens,
    };
  }

  async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) {
      return { success: true };
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    return { success: true };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: safeUserSelect,
    });

    if (!user) {
      throw new UnauthorizedException('Authenticated user no longer exists.');
    }

    return user;
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const identifier = dto.identifier.trim();
    const normalizedEmail = identifier.toLowerCase();

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { mobile: identifier }],
      },
      select: {
        id: true,
        email: true,
        active: true,
      },
    });

    const allowDevPreview = this.configService.get<boolean>(
      'passwordReset.allowDevPreview',
      false,
    );
    const expiresMinutes = this.configService.get<number>(
      'passwordReset.expiresMinutes',
      15,
    );

    const genericResponse = {
      message:
        'If a matching active account exists, password reset instructions have been prepared.',
      deliveryChannel: 'development-preview-only',
      externalDeliveryConfigured: false,
    };

    if (!user || !user.active) {
      return genericResponse;
    }

    const rawResetToken = randomBytes(24).toString('hex');
    const tokenHash = this.hashToken(rawResetToken);
    const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    });

    const dispatchResult = await this.resetDelivery.sendPasswordReset({
      userId: user.id,
      recipientEmail: user.email,
      expiresAt,
    });

    return {
      ...genericResponse,
      deliveryChannel: dispatchResult.channel,
      externalDeliveryConfigured: dispatchResult.dispatched,
      note: dispatchResult.note,
      ...(allowDevPreview ? { devOnlyResetToken: rawResetToken } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashToken(dto.token.trim());
    const resetRecord = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, active: true },
        },
      },
    });

    if (
      !resetRecord ||
      resetRecord.usedAt !== null ||
      resetRecord.expiresAt <= new Date() ||
      !resetRecord.user.active
    ) {
      throw new UnauthorizedException('Invalid or expired password reset token.');
    }

    const newPasswordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: resetRecord.userId },
        data: { passwordHash: newPasswordHash },
      });

      await tx.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: now },
      });

      // Revoke all active refresh sessions after password reset.
      await tx.refreshToken.updateMany({
        where: {
          userId: resetRecord.userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
    });

    return {
      success: true,
      message: 'Password updated successfully. Please sign in with your new password.',
    };
  }

  private async issueSessionTokens(
    userId: string,
    email: string,
    role: UserRole,
  ) {
    const familyId = randomUUID();
    const rawRefreshToken = this.generateOpaqueToken();
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = this.computeRefreshExpiry();

    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash,
        expiresAt,
      },
    });

    const accessToken = await this.signAccessToken({ sub: userId, email, role });
    return { accessToken, refreshToken: rawRefreshToken };
  }

  private async rotateRefreshToken(
    previousTokenId: string,
    familyId: string,
    userId: string,
    email: string,
    role: UserRole,
  ) {
    const rawRefreshToken = this.generateOpaqueToken();
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = this.computeRefreshExpiry();

    await this.prisma.$transaction(async (tx) => {
      const nextRecord = await tx.refreshToken.create({
        data: {
          userId,
          familyId,
          tokenHash,
          expiresAt,
        },
        select: { id: true },
      });

      await tx.refreshToken.update({
        where: { id: previousTokenId },
        data: {
          revokedAt: new Date(),
          replacedByTokenId: nextRecord.id,
        },
      });
    });

    const accessToken = await this.signAccessToken({ sub: userId, email, role });
    return { accessToken, refreshToken: rawRefreshToken };
  }

  private signAccessToken(payload: JwtAccessPayload): Promise<string> {
    return this.jwtService.signAsync(payload);
  }

  private generateOpaqueToken(): string {
    return randomBytes(48).toString('base64url');
  }

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private computeRefreshExpiry(): Date {
    const days = this.configService.get<number>('jwt.refreshExpiresDays', 7);
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }
}
