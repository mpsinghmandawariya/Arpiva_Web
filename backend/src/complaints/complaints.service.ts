import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ComplaintStatus, UserRole } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateComplaintDto, UpdateComplaintDto } from './dto/complaint.dto';

export interface ListComplaintsQuery {
  status?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

const ALLOWED_COMPLAINT_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> =
  {
    [ComplaintStatus.OPEN]: [
      ComplaintStatus.UNDER_REVIEW,
      ComplaintStatus.IN_PROGRESS,
      ComplaintStatus.RESOLVED,
      ComplaintStatus.CLOSED,
    ],
    [ComplaintStatus.UNDER_REVIEW]: [
      ComplaintStatus.IN_PROGRESS,
      ComplaintStatus.RESOLVED,
      ComplaintStatus.CLOSED,
    ],
    [ComplaintStatus.IN_PROGRESS]: [
      ComplaintStatus.RESOLVED,
      ComplaintStatus.CLOSED,
    ],
    [ComplaintStatus.RESOLVED]: [
      ComplaintStatus.CLOSED,
      ComplaintStatus.IN_PROGRESS,
    ],
    [ComplaintStatus.CLOSED]: [],
  };

@Injectable()
export class ComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createForUser(userId: string, dto: CreateComplaintDto) {
    if (dto.donationId) {
      const donation = await this.prisma.donation.findUnique({
        where: { id: dto.donationId },
        select: { id: true, donorId: true, ngo: { select: { userId: true } } },
      });
      if (!donation) {
        throw new NotFoundException('Referenced donation not found.');
      }
      if (
        donation.donorId !== userId &&
        donation.ngo.userId !== userId
      ) {
        throw new ForbiddenException(
          'You can only reference donations associated with your account.',
        );
      }
    }

    const code = `CMP-${new Date().getFullYear()}-${randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    return this.prisma.complaint.create({
      data: {
        complaintCode: code,
        userId,
        donationId: dto.donationId ?? null,
        category: dto.category.trim(),
        subject: dto.subject.trim(),
        description: dto.description.trim(),
        status: ComplaintStatus.OPEN,
      },
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true } },
        donation: { select: { id: true, donationCode: true } },
      },
    });
  }

  async listForUser(userId: string) {
    return this.prisma.complaint.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        donation: { select: { id: true, donationCode: true } },
      },
    });
  }

  async listForAdmin(query: ListComplaintsQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = query.search?.trim();

    let statusWhere: ComplaintStatus | undefined;
    if (query.status && query.status !== 'ALL') {
      const upper = query.status.toUpperCase();
      if (Object.values(ComplaintStatus).includes(upper as ComplaintStatus)) {
        statusWhere = upper as ComplaintStatus;
      }
    }

    const where: any = {
      ...(statusWhere ? { status: statusWhere } : {}),
      ...(query.category && query.category !== 'ALL'
        ? { category: { equals: query.category.trim(), mode: 'insensitive' } }
        : {}),
      ...(search
        ? {
            OR: [
              { complaintCode: { contains: search, mode: 'insensitive' } },
              { subject: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: { id: true, fullName: true, email: true, role: true },
          },
          assignedAdmin: {
            select: { id: true, fullName: true, email: true },
          },
          donation: { select: { id: true, donationCode: true } },
        },
      }),
      this.prisma.complaint.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async updateByAdmin(
    adminId: string,
    complaintId: string,
    dto: UpdateComplaintDto,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.complaint.findUnique({
        where: { id: complaintId },
      });
      if (!existing) {
        throw new NotFoundException('Complaint not found.');
      }

      if (dto.assignedAdminId) {
        const assignee = await tx.user.findUnique({
          where: { id: dto.assignedAdminId },
          select: { id: true, role: true, active: true },
        });
        if (!assignee || assignee.role !== UserRole.ADMIN || !assignee.active) {
          throw new BadRequestException(
            'Complaints can only be assigned to active administrator accounts.',
          );
        }
      }

      const nextStatus = dto.status ?? existing.status;
      if (dto.status && dto.status !== existing.status) {
        const allowed = ALLOWED_COMPLAINT_TRANSITIONS[existing.status] ?? [];
        if (!allowed.includes(dto.status)) {
          throw new BadRequestException(
            `Complaint cannot transition from ${existing.status} to ${dto.status}.`,
          );
        }
      }

      const mergedResolution =
        dto.resolutionNotes?.trim() ?? existing.resolutionNotes;
      if (
        (nextStatus === ComplaintStatus.RESOLVED ||
          nextStatus === ComplaintStatus.CLOSED) &&
        (!mergedResolution || mergedResolution.trim().length < 3)
      ) {
        throw new BadRequestException(
          'Resolution notes are required when resolving or closing a complaint.',
        );
      }

      const record = await tx.complaint.update({
        where: { id: complaintId },
        data: {
          status: nextStatus,
          ...(dto.assignedAdminId !== undefined
            ? { assignedAdminId: dto.assignedAdminId }
            : {}),
          ...(dto.internalNotes !== undefined
            ? { internalNotes: dto.internalNotes.trim() || null }
            : {}),
          ...(dto.resolutionNotes !== undefined
            ? { resolutionNotes: dto.resolutionNotes.trim() || null }
            : {}),
          ...(nextStatus === ComplaintStatus.RESOLVED && !existing.resolvedAt
            ? { resolvedAt: new Date() }
            : {}),
          ...(nextStatus === ComplaintStatus.CLOSED && !existing.closedAt
            ? { closedAt: new Date() }
            : {}),
        },
        include: {
          user: { select: { id: true, fullName: true, email: true, role: true } },
          assignedAdmin: { select: { id: true, fullName: true, email: true } },
          donation: { select: { id: true, donationCode: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: 'COMPLAINT_UPDATED',
          entityType: 'COMPLAINT',
          entityId: complaintId,
          details: `Status=${nextStatus}`,
          beforeState: {
            status: existing.status,
            assignedAdminId: existing.assignedAdminId,
          },
          afterState: {
            status: record.status,
            assignedAdminId: record.assignedAdminId,
          },
        },
      });

      return record;
    });

    await this.notificationsService.create({
      userId: updated.userId,
      title: `Complaint ${updated.complaintCode} Updated`,
      message: `Your complaint status is now ${updated.status}.${updated.resolutionNotes ? ` Resolution: ${updated.resolutionNotes}` : ''}`,
      type: 'COMPLAINT_UPDATE',
      referenceId: updated.id,
    });

    return updated;
  }
}
