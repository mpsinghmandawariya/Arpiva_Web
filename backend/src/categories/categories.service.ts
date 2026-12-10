import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAllActive() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { categoryName: 'asc' },
      select: {
        id: true,
        categoryName: true,
        description: true,
        imagePath: true,
        isActive: true,
      },
    });
  }
}
