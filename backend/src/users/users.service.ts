import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

export const safeUserSelect = {
  id: true,
  fullName: true,
  email: true,
  mobile: true,
  role: true,
  active: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
  profile: {
    select: {
      id: true,
      profileImage: true,
      city: true,
      village: true,
      pincode: true,
      bloodGroup: true,
      language: true,
      about: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  addresses: {
    select: {
      id: true,
      addressLine: true,
      city: true,
      state: true,
      pincode: true,
      isDefault: true,
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: safeUserSelect,
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    return user;
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true },
        });

        if (!existing) {
          throw new NotFoundException('User account not found.');
        }

        if (dto.fullName !== undefined || dto.mobile !== undefined) {
          await tx.user.update({
            where: { id: userId },
            data: {
              ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
              ...(dto.mobile !== undefined ? { mobile: dto.mobile.trim() } : {}),
            },
          });
        }

        await tx.userProfile.upsert({
          where: { userId },
          create: {
            userId,
            profileImage: dto.profileImage,
            city: dto.city?.trim(),
            village: dto.village?.trim(),
            pincode: dto.pincode?.trim(),
            bloodGroup: dto.bloodGroup?.trim(),
            language: dto.language?.trim() ?? 'English',
            about: dto.about?.trim(),
          },
          update: {
            ...(dto.profileImage !== undefined ? { profileImage: dto.profileImage } : {}),
            ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
            ...(dto.village !== undefined ? { village: dto.village.trim() } : {}),
            ...(dto.pincode !== undefined ? { pincode: dto.pincode.trim() } : {}),
            ...(dto.bloodGroup !== undefined ? { bloodGroup: dto.bloodGroup.trim() } : {}),
            ...(dto.language !== undefined ? { language: dto.language.trim() } : {}),
            ...(dto.about !== undefined ? { about: dto.about.trim() } : {}),
          },
        });

        return tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: safeUserSelect,
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Mobile number is already registered to another account.');
      }
      throw error;
    }
  }
}
