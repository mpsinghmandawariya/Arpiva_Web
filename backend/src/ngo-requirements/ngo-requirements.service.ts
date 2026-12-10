import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { VerificationStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  CreateRequirementDto,
  UpdateRequirementDto,
} from './dto/requirement.dto';

@Injectable()
export class NgoRequirementsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForMyNgo(userId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    return this.prisma.ngoRequirement.findMany({
      where: { ngoId: ngo.id },
      orderBy: { createdAt: 'desc' },
      include: {
        items: {
          include: { category: true },
        },
      },
    });
  }

  async createForMyNgo(userId: string, dto: CreateRequirementDto) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true, verificationStatus: true, isActive: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }
    if (!ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ForbiddenException(
        'Only verified and active NGOs can publish requirements.',
      );
    }

    const categoryIds = [...new Set(dto.items.map((i) => i.categoryId))];
    const categories = await this.prisma.category.findMany({
      where: { id: { in: categoryIds }, isActive: true },
      select: { id: true },
    });
    if (categories.length !== categoryIds.length) {
      throw new BadRequestException(
        'One or more requirement categories are invalid.',
      );
    }

    return this.prisma.ngoRequirement.create({
      data: {
        ngoId: ngo.id,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        requiredBy: dto.requiredBy ? new Date(dto.requiredBy) : null,
        items: {
          create: dto.items.map((item) => ({
            categoryId: item.categoryId,
            itemName: item.itemName.trim(),
            requiredQuantity: item.requiredQuantity,
            unit: item.unit.trim(),
          })),
        },
      },
      include: {
        items: {
          include: { category: true },
        },
      },
    });
  }

  async updateForMyNgo(
    userId: string,
    requirementId: string,
    dto: UpdateRequirementDto,
  ) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    const existing = await this.prisma.ngoRequirement.findUnique({
      where: { id: requirementId },
      select: { id: true, ngoId: true },
    });
    if (!existing) {
      throw new NotFoundException('Requirement not found.');
    }
    if (existing.ngoId !== ngo.id) {
      throw new ForbiddenException(
        'You do not have permission to update this requirement.',
      );
    }

    return this.prisma.ngoRequirement.update({
      where: { id: requirementId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: {
        items: {
          include: { category: true },
        },
      },
    });
  }
}
