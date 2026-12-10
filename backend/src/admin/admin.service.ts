import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentStatus,
  DonationStatus,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AdminCategoryDto,
  AdminEntityStatusDto,
  UpdateAdminCategoryDto,
  UpdateSystemSettingsDto,
  UpdateUserStatusDto,
} from './dto/phase9-admin.dto';
import {
  AssignPickerDto,
  CancelAssignmentDto,
  ReassignPickerDto,
  VerifyPickerDto,
} from './dto/picker-assignment.dto';
import { UpdateNgoUpiDto } from './dto/update-ngo-upi.dto';
import { VerifyNgoDto } from './dto/verify-ngo.dto';

const ACTIVE_ASSIGNMENT_STATUSES: AssignmentStatus[] = [
  AssignmentStatus.ASSIGNED,
  AssignmentStatus.ACCEPTED,
  AssignmentStatus.ARRIVED_PICKUP,
  AssignmentStatus.PICKED_UP,
  AssignmentStatus.IN_TRANSIT,
  AssignmentStatus.ARRIVED_DELIVERY,
];

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listNgos(statusFilter?: string) {
    let statusWhere: VerificationStatus | undefined;
    if (statusFilter && statusFilter !== 'ALL') {
      const upper = statusFilter.toUpperCase();
      if (
        Object.values(VerificationStatus).includes(upper as VerificationStatus)
      ) {
        statusWhere = upper as VerificationStatus;
      }
    }

    const ngos = await this.prisma.ngo.findMany({
      where: statusWhere ? { verificationStatus: statusWhere } : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            mobile: true,
          },
        },
        documents: {
          orderBy: { uploadedAt: 'desc' },
        },
      },
    });

    return ngos.map((ngo) => ({
      ...ngo,
      isVerified: ngo.verificationStatus === VerificationStatus.VERIFIED,
      documents: (ngo.documents ?? []).map((doc) => ({
        ...doc,
        url: `/api/v1/ngos/me/documents/${doc.id}`,
      })),
    }));
  }

  async verifyNgo(adminUserId: string, ngoId: string, dto: VerifyNgoDto) {
    if (
      dto.status !== VerificationStatus.VERIFIED &&
      dto.status !== VerificationStatus.REJECTED
    ) {
      throw new BadRequestException(
        'NGO verification decision must be VERIFIED or REJECTED.',
      );
    }

    if (
      dto.status === VerificationStatus.REJECTED &&
      (!dto.reason || dto.reason.trim().length < 3)
    ) {
      throw new BadRequestException(
        'Please provide a reason when rejecting NGO verification.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.ngo.findUnique({
        where: { id: ngoId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundException('NGO not found.');
      }

      const ngo = await tx.ngo.update({
        where: { id: ngoId },
        data: {
          verificationStatus: dto.status,
          verifiedAt:
            dto.status === VerificationStatus.VERIFIED ? new Date() : null,
          rejectionReason:
            dto.status === VerificationStatus.REJECTED
              ? dto.reason!.trim()
              : null,
        },
        include: {
          documents: true,
        },
      });

      await tx.ngoDocument.updateMany({
        where: { ngoId },
        data: { verificationStatus: dto.status },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminUserId,
          action:
            dto.status === VerificationStatus.VERIFIED
              ? 'NGO_VERIFIED'
              : 'NGO_REJECTED',
          entityType: 'NGO',
          entityId: ngoId,
          details: dto.reason?.trim() || null,
        },
      });

      return ngo;
    });

    return {
      ...updated,
      isVerified: updated.verificationStatus === VerificationStatus.VERIFIED,
    };
  }

  async listPickers(statusFilter?: string, availableOnly?: string) {
    let statusWhere: VerificationStatus | undefined;
    if (statusFilter && statusFilter !== 'ALL') {
      const upper = statusFilter.toUpperCase();
      if (
        Object.values(VerificationStatus).includes(upper as VerificationStatus)
      ) {
        statusWhere = upper as VerificationStatus;
      }
    }

    const pickers = await this.prisma.pickerProfile.findMany({
      where: {
        ...(statusWhere ? { verificationStatus: statusWhere } : {}),
        ...(availableOnly === 'true'
          ? { isAvailable: true, isActive: true }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            mobile: true,
          },
        },
        documents: {
          orderBy: { uploadedAt: 'desc' },
        },
      },
    });

    return pickers.map((picker) => ({
      ...picker,
      isVerified: picker.verificationStatus === VerificationStatus.VERIFIED,
      documents: (picker.documents ?? []).map((doc) => ({
        ...doc,
        url: `/api/v1/pickers/me/documents/${doc.id}`,
      })),
    }));
  }

  async verifyPicker(
    adminUserId: string,
    pickerId: string,
    dto: VerifyPickerDto,
  ) {
    if (
      dto.status !== VerificationStatus.VERIFIED &&
      dto.status !== VerificationStatus.REJECTED
    ) {
      throw new BadRequestException(
        'Picker verification decision must be VERIFIED or REJECTED.',
      );
    }

    if (
      dto.status === VerificationStatus.REJECTED &&
      (!dto.reason || dto.reason.trim().length < 3)
    ) {
      throw new BadRequestException(
        'Please provide a reason when rejecting picker verification.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.pickerProfile.findUnique({
        where: { id: pickerId },
        select: { id: true, userId: true },
      });
      if (!existing) {
        throw new NotFoundException('Picker profile not found.');
      }

      const picker = await tx.pickerProfile.update({
        where: { id: pickerId },
        data: {
          verificationStatus: dto.status,
          verifiedAt:
            dto.status === VerificationStatus.VERIFIED ? new Date() : null,
          rejectionReason:
            dto.status === VerificationStatus.REJECTED
              ? dto.reason!.trim()
              : null,
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: {
          documents: true,
        },
      });

      await tx.pickerDocument.updateMany({
        where: { pickerId },
        data: { verificationStatus: dto.status },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminUserId,
          action:
            dto.status === VerificationStatus.VERIFIED
              ? 'PICKER_VERIFIED'
              : 'PICKER_REJECTED',
          entityType: 'PICKER',
          entityId: pickerId,
          details: dto.reason?.trim() || null,
        },
      });

      return picker;
    });

    await this.notificationsService.create({
      userId: updated.userId,
      title:
        dto.status === VerificationStatus.VERIFIED
          ? 'Picker Account Verified'
          : 'Picker Verification Rejected',
      message:
        dto.status === VerificationStatus.VERIFIED
          ? 'Your picker profile has been verified. You can now receive pickup assignments.'
          : `Your picker verification was rejected: ${dto.reason?.trim()}`,
      type: 'PICKER_VERIFICATION',
      referenceId: updated.id,
    });

    return {
      ...updated,
      isVerified: updated.verificationStatus === VerificationStatus.VERIFIED,
    };
  }

  async listUnassignedAcceptedDonations() {
    return this.prisma.donation.findMany({
      where: {
        status: DonationStatus.ACCEPTED,
      },
      orderBy: { createdAt: 'asc' },
      include: {
        donor: {
          select: { id: true, fullName: true, mobile: true },
        },
        ngo: {
          select: {
            id: true,
            organizationName: true,
            location: true,
            addressText: true,
          },
        },
        address: true,
        items: {
          include: {
            category: { select: { id: true, categoryName: true } },
          },
        },
      },
    });
  }

  async listAssignments(statusFilter?: string) {
    let statusWhere: AssignmentStatus | undefined;
    if (statusFilter && statusFilter !== 'ALL') {
      const upper = statusFilter.toUpperCase();
      if (
        Object.values(AssignmentStatus).includes(upper as AssignmentStatus)
      ) {
        statusWhere = upper as AssignmentStatus;
      }
    }

    const assignments = await this.prisma.donationAssignment.findMany({
      where: statusWhere ? { status: statusWhere } : undefined,
      orderBy: { assignedAt: 'desc' },
      include: {
        picker: {
          select: {
            id: true,
            fullName: true,
            mobile: true,
            city: true,
            verificationStatus: true,
          },
        },
        pickupJob: true,
        donation: {
          include: {
            donor: { select: { id: true, fullName: true, mobile: true } },
            ngo: {
              select: {
                id: true,
                organizationName: true,
                location: true,
                addressText: true,
              },
            },
            address: true,
            items: {
              include: {
                category: { select: { id: true, categoryName: true } },
              },
            },
            evidenceFiles: {
              select: {
                id: true,
                evidenceType: true,
                originalFilename: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    return assignments.map((a) => ({
      ...a,
      donation: a.donation
        ? {
            ...a.donation,
            evidenceFiles: (a.donation.evidenceFiles ?? []).map((ev) => ({
              ...ev,
              url: `/api/v1/uploads/${ev.id}`,
            })),
          }
        : null,
    }));
  }

  async assignPicker(
    adminUserId: string,
    donationId: string,
    dto: AssignPickerDto,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const picker = await tx.pickerProfile.findUnique({
        where: { id: dto.pickerId },
      });
      if (!picker) {
        throw new NotFoundException('Picker profile not found.');
      }
      if (
        picker.verificationStatus !== VerificationStatus.VERIFIED ||
        !picker.isActive
      ) {
        throw new BadRequestException(
          'Only verified and active pickers can be assigned to donations.',
        );
      }
      if (!picker.isAvailable) {
        throw new BadRequestException(
          'Selected picker is currently unavailable for assignments.',
        );
      }

      const donation = await tx.donation.findUnique({
        where: { id: donationId },
        include: {
          ngo: { select: { id: true, userId: true, organizationName: true } },
        },
      });
      if (!donation) {
        throw new NotFoundException('Donation not found.');
      }

      const existingActive = await tx.donationAssignment.findFirst({
        where: {
          donationId,
          status: { in: ACTIVE_ASSIGNMENT_STATUSES },
        },
        select: { id: true },
      });
      if (existingActive) {
        throw new ConflictException(
          'This donation already has an active picker assignment.',
        );
      }

      if (
        donation.status !== DonationStatus.ACCEPTED &&
        donation.status !== DonationStatus.FAILED_PICKUP
      ) {
        throw new BadRequestException(
          `Donation in ${donation.status} state cannot be assigned to a picker.`,
        );
      }

      const assignment = await tx.donationAssignment.create({
        data: {
          donationId,
          pickerId: picker.id,
          assignedBy: adminUserId,
          status: AssignmentStatus.ASSIGNED,
          notes: dto.notes?.trim() || null,
          pickupJob: {
            create: {},
          },
        },
        include: {
          picker: true,
          pickupJob: true,
        },
      });

      await tx.donation.update({
        where: { id: donationId },
        data: { status: DonationStatus.PICKER_ASSIGNED },
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId,
          previousStatus: donation.status,
          status: DonationStatus.PICKER_ASSIGNED,
          actorRole: UserRole.ADMIN,
          updatedBy: adminUserId,
          remarks:
            dto.notes?.trim() ||
            `Picker ${picker.fullName} assigned for collection.`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminUserId,
          action: 'PICKER_ASSIGNED',
          entityType: 'DONATION_ASSIGNMENT',
          entityId: assignment.id,
          details: `Donation=${donation.donationCode}, Picker=${picker.id}`,
        },
      });

      return { assignment, donation, picker };
    });

    await this.notificationsService.createMany([
      {
        userId: result.picker.userId,
        title: 'New Pickup Assignment',
        message: `You have been assigned pickup for donation ${result.donation.donationCode}.`,
        type: 'PICKUP_ASSIGNED',
        referenceId: result.assignment.id,
      },
      {
        userId: result.donation.donorId,
        title: 'Picker Assigned',
        message: `${result.picker.fullName} has been assigned to collect donation ${result.donation.donationCode}.`,
        type: 'PICKER_ASSIGNED',
        referenceId: result.donation.id,
      },
      {
        userId: result.donation.ngo.userId,
        title: 'Picker Assigned to Donation',
        message: `${result.picker.fullName} will collect and deliver ${result.donation.donationCode}.`,
        type: 'PICKER_ASSIGNED',
        referenceId: result.donation.id,
      },
    ]);

    return result.assignment;
  }

  async reassignPicker(
    adminUserId: string,
    assignmentId: string,
    dto: ReassignPickerDto,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.donationAssignment.findUnique({
        where: { id: assignmentId },
        include: {
          picker: true,
          donation: {
            include: {
              ngo: { select: { userId: true, organizationName: true } },
            },
          },
        },
      });
      if (!existing) {
        throw new NotFoundException('Assignment not found.');
      }

      const reassignable: AssignmentStatus[] = [
        AssignmentStatus.ASSIGNED,
        AssignmentStatus.ACCEPTED,
        AssignmentStatus.ARRIVED_PICKUP,
        AssignmentStatus.FAILED,
      ];
      if (!reassignable.includes(existing.status)) {
        throw new BadRequestException(
          `Cannot reassign assignment once items are ${existing.status}.`,
        );
      }

      if (existing.pickerId === dto.pickerId) {
        throw new BadRequestException(
          'Please select a different picker for reassignment.',
        );
      }

      const newPicker = await tx.pickerProfile.findUnique({
        where: { id: dto.pickerId },
      });
      if (!newPicker) {
        throw new NotFoundException('New picker profile not found.');
      }
      if (
        newPicker.verificationStatus !== VerificationStatus.VERIFIED ||
        !newPicker.isActive ||
        !newPicker.isAvailable
      ) {
        throw new BadRequestException(
          'New picker must be verified, active, and available.',
        );
      }

      await tx.donationAssignment.update({
        where: { id: assignmentId },
        data: {
          status: AssignmentStatus.CANCELLED,
          cancelReason: `Reassigned: ${dto.reason.trim()}`,
          cancelledAt: new Date(),
        },
      });

      const created = await tx.donationAssignment.create({
        data: {
          donationId: existing.donationId,
          pickerId: newPicker.id,
          assignedBy: adminUserId,
          status: AssignmentStatus.ASSIGNED,
          notes: `Reassigned from ${existing.picker.fullName}: ${dto.reason.trim()}`,
          pickupJob: { create: {} },
        },
        include: {
          picker: true,
          pickupJob: true,
        },
      });

      await tx.donation.update({
        where: { id: existing.donationId },
        data: { status: DonationStatus.PICKER_ASSIGNED },
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId: existing.donationId,
          previousStatus: existing.donation.status,
          status: DonationStatus.PICKER_ASSIGNED,
          actorRole: UserRole.ADMIN,
          updatedBy: adminUserId,
          remarks: `Picker reassigned to ${newPicker.fullName}: ${dto.reason.trim()}`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminUserId,
          action: 'PICKER_REASSIGNED',
          entityType: 'DONATION_ASSIGNMENT',
          entityId: created.id,
          details: `OldAssignment=${assignmentId}, NewPicker=${newPicker.id}, Reason=${dto.reason.trim()}`,
        },
      });

      return { existing, created, newPicker };
    });

    await this.notificationsService.createMany([
      {
        userId: result.existing.picker.userId,
        title: 'Pickup Assignment Reassigned',
        message: `Assignment for donation ${result.existing.donation.donationCode} has been reassigned.`,
        type: 'PICKUP_REASSIGNED',
        referenceId: result.existing.id,
      },
      {
        userId: result.newPicker.userId,
        title: 'New Pickup Assignment',
        message: `You have been assigned pickup for donation ${result.existing.donation.donationCode}.`,
        type: 'PICKUP_ASSIGNED',
        referenceId: result.created.id,
      },
      {
        userId: result.existing.donation.donorId,
        title: 'Picker Updated',
        message: `${result.newPicker.fullName} is now assigned to collect donation ${result.existing.donation.donationCode}.`,
        type: 'PICKUP_REASSIGNED',
        referenceId: result.existing.donationId,
      },
    ]);

    return result.created;
  }

  async cancelAssignment(
    adminUserId: string,
    assignmentId: string,
    dto: CancelAssignmentDto,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.donationAssignment.findUnique({
        where: { id: assignmentId },
        include: {
          picker: true,
          donation: true,
        },
      });
      if (!existing) {
        throw new NotFoundException('Assignment not found.');
      }

      const cancellable: AssignmentStatus[] = [
        AssignmentStatus.ASSIGNED,
        AssignmentStatus.ACCEPTED,
        AssignmentStatus.ARRIVED_PICKUP,
        AssignmentStatus.FAILED,
      ];
      if (!cancellable.includes(existing.status)) {
        throw new BadRequestException(
          `Cannot cancel assignment in ${existing.status} state.`,
        );
      }

      const cancelled = await tx.donationAssignment.update({
        where: { id: assignmentId },
        data: {
          status: AssignmentStatus.CANCELLED,
          cancelReason: dto.reason.trim(),
          cancelledAt: new Date(),
        },
      });

      await tx.donation.update({
        where: { id: existing.donationId },
        data: { status: DonationStatus.ACCEPTED },
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId: existing.donationId,
          previousStatus: existing.donation.status,
          status: DonationStatus.ACCEPTED,
          actorRole: UserRole.ADMIN,
          updatedBy: adminUserId,
          remarks: `Assignment cancelled by admin: ${dto.reason.trim()}`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminUserId,
          action: 'ASSIGNMENT_CANCELLED',
          entityType: 'DONATION_ASSIGNMENT',
          entityId: assignmentId,
          details: dto.reason.trim(),
        },
      });

      return { existing, cancelled };
    });

    await this.notificationsService.createMany([
      {
        userId: result.existing.picker.userId,
        title: 'Assignment Cancelled',
        message: `Your assignment for donation ${result.existing.donation.donationCode} was cancelled: ${dto.reason.trim()}`,
        type: 'ASSIGNMENT_CANCELLED',
        referenceId: result.cancelled.id,
      },
      {
        userId: result.existing.donation.donorId,
        title: 'Pickup Schedule Update',
        message: `Picker assignment for donation ${result.existing.donation.donationCode} was cancelled and is awaiting a new picker.`,
        type: 'ASSIGNMENT_CANCELLED',
        referenceId: result.existing.donationId,
      },
    ]);

    return result.cancelled;
  }

  async listUsers(query: {
    search?: string;
    role?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = query.search?.trim();

    let roleWhere: UserRole | undefined;
    if (query.role && query.role !== 'ALL') {
      const upper = query.role.toUpperCase();
      if (Object.values(UserRole).includes(upper as UserRole)) {
        roleWhere = upper as UserRole;
      }
    }

    let activeWhere: boolean | undefined;
    if (query.status?.toUpperCase() === 'ACTIVE') activeWhere = true;
    if (query.status?.toUpperCase() === 'SUSPENDED') activeWhere = false;

    const where: any = {
      ...(roleWhere ? { role: roleWhere } : {}),
      ...(activeWhere !== undefined ? { active: activeWhere } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { mobile: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          fullName: true,
          email: true,
          mobile: true,
          role: true,
          active: true,
          suspensionReason: true,
          suspendedAt: true,
          emailVerified: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { donations: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getUserDetails(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        role: true,
        active: true,
        suspensionReason: true,
        suspendedAt: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
        profile: true,
        ngo: {
          select: {
            id: true,
            organizationName: true,
            verificationStatus: true,
            isActive: true,
          },
        },
        pickerProfile: {
          select: {
            id: true,
            city: true,
            verificationStatus: true,
            isActive: true,
          },
        },
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            donationCode: true,
            status: true,
            createdAt: true,
            ngo: { select: { organizationName: true } },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const auditHistory = await this.prisma.auditLog.findMany({
      where: { entityType: 'USER', entityId: userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return { ...user, auditHistory };
  }

  async updateUserStatus(
    adminId: string,
    userId: string,
    dto: UpdateUserStatusDto,
  ) {
    if (userId === adminId && !dto.active) {
      throw new ForbiddenException(
        'Administrators cannot suspend their own active account.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, active: true, suspensionReason: true },
      });
      if (!existing) {
        throw new NotFoundException('User not found.');
      }

      const user = await tx.user.update({
        where: { id: userId },
        data: {
          active: dto.active,
          suspensionReason: dto.active ? null : dto.reason.trim(),
          suspendedAt: dto.active ? null : new Date(),
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          active: true,
          suspensionReason: true,
          suspendedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: dto.active ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
          entityType: 'USER',
          entityId: userId,
          details: dto.reason.trim(),
          beforeState: { active: existing.active },
          afterState: { active: user.active },
        },
      });

      return user;
    });

    await this.notificationsService.create({
      userId,
      title: dto.active ? 'Account Reactivated' : 'Account Suspended',
      message: dto.active
        ? 'Your ARPIVA account has been reactivated.'
        : `Your ARPIVA account was suspended: ${dto.reason.trim()}`,
      type: 'ACCOUNT_STATUS',
      referenceId: userId,
    });

    return updated;
  }

  async getNgoDetails(ngoId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { id: ngoId },
      include: {
        user: { select: { id: true, fullName: true, email: true, mobile: true } },
        documents: { orderBy: { uploadedAt: 'desc' } },
        requirements: {
          include: { items: { include: { category: true } } },
        },
      },
    });
    if (!ngo) {
      throw new NotFoundException('NGO not found.');
    }

    const verificationHistory = await this.prisma.auditLog.findMany({
      where: { entityType: 'NGO', entityId: ngoId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      ...ngo,
      isVerified: ngo.verificationStatus === VerificationStatus.VERIFIED,
      documents: (ngo.documents ?? []).map((doc) => ({
        ...doc,
        url: `/api/v1/ngos/me/documents/${doc.id}`,
      })),
      verificationHistory,
    };
  }

  async requestNgoInfo(adminId: string, ngoId: string, reason: string) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.ngo.findUnique({
        where: { id: ngoId },
        select: { id: true, userId: true, verificationStatus: true },
      });
      if (!existing) {
        throw new NotFoundException('NGO not found.');
      }

      const ngo = await tx.ngo.update({
        where: { id: ngoId },
        data: {
          verificationStatus: VerificationStatus.MORE_INFO_REQUIRED,
          infoRequestReason: reason.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: 'NGO_INFO_REQUESTED',
          entityType: 'NGO',
          entityId: ngoId,
          details: reason.trim(),
          beforeState: { verificationStatus: existing.verificationStatus },
          afterState: {
            verificationStatus: VerificationStatus.MORE_INFO_REQUIRED,
          },
        },
      });

      return ngo;
    });

    await this.notificationsService.create({
      userId: updated.userId,
      title: 'Additional Information Requested',
      message: `Admin requested more information for your NGO verification: ${reason.trim()}`,
      type: 'NGO_INFO_REQUESTED',
      referenceId: ngoId,
    });

    return {
      ...updated,
      isVerified: false,
    };
  }

  async updateNgoStatus(
    adminId: string,
    ngoId: string,
    dto: AdminEntityStatusDto,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.ngo.findUnique({
        where: { id: ngoId },
        select: { id: true, userId: true, isActive: true },
      });
      if (!existing) {
        throw new NotFoundException('NGO not found.');
      }

      const ngo = await tx.ngo.update({
        where: { id: ngoId },
        data: { isActive: dto.isActive },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: dto.isActive ? 'NGO_REACTIVATED' : 'NGO_SUSPENDED',
          entityType: 'NGO',
          entityId: ngoId,
          details: dto.reason.trim(),
          beforeState: { isActive: existing.isActive },
          afterState: { isActive: ngo.isActive },
        },
      });

      return ngo;
    });

    await this.notificationsService.create({
      userId: updated.userId,
      title: dto.isActive ? 'NGO Reactivated' : 'NGO Suspended',
      message: dto.isActive
        ? 'Your NGO account has been reactivated.'
        : `Your NGO account has been suspended: ${dto.reason.trim()}`,
      type: 'NGO_STATUS',
      referenceId: ngoId,
    });

    return {
      ...updated,
      isVerified: updated.verificationStatus === VerificationStatus.VERIFIED,
    };
  }

  async getPickerDetails(pickerId: string) {
    const picker = await this.prisma.pickerProfile.findUnique({
      where: { id: pickerId },
      include: {
        user: { select: { id: true, fullName: true, email: true, mobile: true } },
        documents: { orderBy: { uploadedAt: 'desc' } },
        assignments: {
          orderBy: { assignedAt: 'desc' },
          take: 25,
          include: {
            donation: { select: { id: true, donationCode: true, status: true } },
            pickupJob: true,
          },
        },
      },
    });
    if (!picker) {
      throw new NotFoundException('Picker profile not found.');
    }

    return {
      ...picker,
      isVerified: picker.verificationStatus === VerificationStatus.VERIFIED,
      documents: (picker.documents ?? []).map((doc) => ({
        ...doc,
        url: `/api/v1/pickers/me/documents/${doc.id}`,
      })),
    };
  }

  async updatePickerStatus(
    adminId: string,
    pickerId: string,
    dto: AdminEntityStatusDto,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.pickerProfile.findUnique({
        where: { id: pickerId },
        select: { id: true, userId: true, isActive: true },
      });
      if (!existing) {
        throw new NotFoundException('Picker profile not found.');
      }

      const picker = await tx.pickerProfile.update({
        where: { id: pickerId },
        data: {
          isActive: dto.isActive,
          ...(!dto.isActive ? { isAvailable: false } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: dto.isActive ? 'PICKER_REACTIVATED' : 'PICKER_SUSPENDED',
          entityType: 'PICKER',
          entityId: pickerId,
          details: dto.reason.trim(),
          beforeState: { isActive: existing.isActive },
          afterState: { isActive: picker.isActive },
        },
      });

      return picker;
    });

    await this.notificationsService.create({
      userId: updated.userId,
      title: dto.isActive ? 'Picker Account Reactivated' : 'Picker Account Suspended',
      message: dto.isActive
        ? 'Your picker account is active again.'
        : `Your picker account was suspended: ${dto.reason.trim()}`,
      type: 'PICKER_STATUS',
      referenceId: pickerId,
    });

    return {
      ...updated,
      isVerified: updated.verificationStatus === VerificationStatus.VERIFIED,
    };
  }

  async listDonationsForAdmin(query: {
    search?: string;
    status?: string;
    ngoId?: string;
    categoryId?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = query.search?.trim();

    let statusWhere: DonationStatus | undefined;
    if (query.status && query.status !== 'ALL') {
      const upper = query.status.toUpperCase();
      if (Object.values(DonationStatus).includes(upper as DonationStatus)) {
        statusWhere = upper as DonationStatus;
      }
    }

    const where: any = {
      ...(statusWhere ? { status: statusWhere } : {}),
      ...(query.ngoId ? { ngoId: query.ngoId } : {}),
      ...(query.categoryId
        ? { items: { some: { categoryId: query.categoryId } } }
        : {}),
      ...(search
        ? {
            OR: [
              { donationCode: { contains: search, mode: 'insensitive' } },
              { donor: { fullName: { contains: search, mode: 'insensitive' } } },
              {
                ngo: {
                  organizationName: { contains: search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.donation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          donor: { select: { id: true, fullName: true, email: true } },
          ngo: { select: { id: true, organizationName: true, location: true } },
          items: {
            include: { category: { select: { id: true, categoryName: true } } },
          },
          evidenceFiles: { select: { id: true, evidenceType: true } },
        },
      }),
      this.prisma.donation.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getDonationDetailsForAdmin(donationId: string) {
    const donation = await this.prisma.donation.findUnique({
      where: { id: donationId },
      include: {
        donor: {
          select: { id: true, fullName: true, email: true, mobile: true },
        },
        ngo: {
          select: {
            id: true,
            organizationName: true,
            location: true,
            addressText: true,
            verificationStatus: true,
          },
        },
        address: true,
        items: {
          include: { category: { select: { id: true, categoryName: true } } },
        },
        evidenceFiles: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            evidenceType: true,
            originalFilename: true,
            createdAt: true,
          },
        },
        statusEvents: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            previousStatus: true,
            status: true,
            actorRole: true,
            remarks: true,
            createdAt: true,
          },
        },
        assignments: {
          orderBy: { assignedAt: 'desc' },
          include: {
            picker: {
              select: { id: true, fullName: true, mobile: true, city: true },
            },
            pickupJob: true,
          },
        },
      },
    });
    if (!donation) {
      throw new NotFoundException('Donation not found.');
    }

    return {
      ...donation,
      evidenceFiles: (donation.evidenceFiles ?? []).map((f) => ({
        ...f,
        url: `/api/v1/uploads/${f.id}`,
      })),
    };
  }

  getDistributionPlaceholder() {
    return {
      implemented: false,
      items: [],
      total: 0,
      message:
        'Distribution & certificate monitoring awaits Phase 7 (Distribution, Completion & Certificates).',
    };
  }

  getPaymentsPlaceholder() {
    return {
      implemented: false,
      items: [],
      total: 0,
      message:
        'Automated payment gateway webhooks are disabled. Use Manual UPI QR Intents for simplified QR donations.',
    };
  }

  async updateNgoUpi(
    adminId: string,
    ngoId: string,
    dto: UpdateNgoUpiDto,
  ) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { id: ngoId },
      select: {
        id: true,
        organizationName: true,
        upiId: true,
        upiMerchantName: true,
        verificationStatus: true,
      },
    });
    if (!ngo) {
      throw new NotFoundException('NGO not found.');
    }
    if (ngo.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new BadRequestException(
        'Only verified NGOs can have a UPI ID configured for donor QR donations.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.ngo.update({
        where: { id: ngoId },
        data: {
          upiId: dto.upiId.trim(),
          upiMerchantName:
            dto.upiMerchantName?.trim() || ngo.organizationName,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: 'ADMIN_NGO_UPI_UPDATED',
          entityType: 'NGO',
          entityId: ngoId,
          beforeState: { upiId: ngo.upiId ?? null },
          afterState: {
            upiId: next.upiId,
            upiMerchantName: next.upiMerchantName,
          },
        },
      });
      return next;
    });

    return {
      id: updated.id,
      organizationName: updated.organizationName,
      upiId: updated.upiId,
      upiMerchantName: updated.upiMerchantName,
    };
  }

  async listMoneyQrIntents() {
    const records = await this.prisma.moneyDonation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        donor: { select: { id: true, fullName: true, email: true } },
        ngo: { select: { id: true, organizationName: true } },
      },
    });
    return {
      total: records.length,
      items: records.map((r) => ({
        ...r,
        verificationStatus: 'UNVERIFIED_MANUAL_QR',
      })),
    };
  }

  getRefundsPlaceholder() {
    return {
      implemented: false,
      items: [],
      total: 0,
      message:
        'Refund management awaits Phase 8 (Payment Gateway & Webhook Integration).',
    };
  }

  async listAllCategories() {
    return this.prisma.category.findMany({
      orderBy: { categoryName: 'asc' },
      include: {
        _count: {
          select: { donationItems: true, ngoRequirementItems: true },
        },
      },
    });
  }

  async createCategory(adminId: string, dto: AdminCategoryDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await tx.category.create({
          data: {
            categoryName: dto.categoryName.trim(),
            description: dto.description?.trim() || null,
            isActive: dto.isActive ?? true,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: adminId,
            actorRole: UserRole.ADMIN,
            action: 'CATEGORY_CREATED',
            entityType: 'CATEGORY',
            entityId: category.id,
            details: category.categoryName,
          },
        });
        return category;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A category with this name already exists.');
      }
      throw error;
    }
  }

  async updateCategory(
    adminId: string,
    categoryId: string,
    dto: UpdateAdminCategoryDto,
  ) {
    const existing = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!existing) {
      throw new NotFoundException('Category not found.');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.category.update({
          where: { id: categoryId },
          data: {
            ...(dto.categoryName !== undefined
              ? { categoryName: dto.categoryName.trim() }
              : {}),
            ...(dto.description !== undefined
              ? { description: dto.description.trim() || null }
              : {}),
            ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: adminId,
            actorRole: UserRole.ADMIN,
            action: 'CATEGORY_UPDATED',
            entityType: 'CATEGORY',
            entityId: categoryId,
            details: updated.categoryName,
            beforeState: {
              categoryName: existing.categoryName,
              isActive: existing.isActive,
            },
            afterState: {
              categoryName: updated.categoryName,
              isActive: updated.isActive,
            },
          },
        });

        return updated;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A category with this name already exists.');
      }
      throw error;
    }
  }

  async deleteCategory(adminId: string, categoryId: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
      include: {
        _count: {
          select: { donationItems: true, ngoRequirementItems: true },
        },
      },
    });
    if (!category) {
      throw new NotFoundException('Category not found.');
    }
    if (
      (category._count?.donationItems ?? 0) > 0 ||
      (category._count?.ngoRequirementItems ?? 0) > 0
    ) {
      throw new ConflictException(
        'Categories referenced by donation or NGO requirement records cannot be deleted. Deactivate it instead.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.category.delete({ where: { id: categoryId } });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: 'CATEGORY_DELETED',
          entityType: 'CATEGORY',
          entityId: categoryId,
          details: category.categoryName,
        },
      });
    });

    return { deleted: true, id: categoryId };
  }

  async listAuditLogs(query: {
    action?: string;
    entityType?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 30));

    const where: any = {
      ...(query.action ? { action: query.action.trim().toUpperCase() } : {}),
      ...(query.entityType
        ? { entityType: query.entityType.trim().toUpperCase() }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          actor: {
            select: { id: true, fullName: true, email: true, role: true },
          },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getSystemSettings() {
    const existing = await this.prisma.systemSetting.findUnique({
      where: { key: 'default' },
    });
    if (existing) return existing;

    return this.prisma.systemSetting.create({
      data: {
        key: 'default',
        allowedUploadTypes: [
          'image/jpeg',
          'image/png',
          'image/webp',
          'application/pdf',
        ],
        maxUploadSizeMb: 5,
        minMoneyDonationInr: 1,
        maxMoneyDonationInr: 100000,
        maintenanceMode: false,
      },
    });
  }

  async updateSystemSettings(adminId: string, dto: UpdateSystemSettingsDto) {
    const current = await this.getSystemSettings();
    const minInr = dto.minMoneyDonationInr ?? current.minMoneyDonationInr;
    const maxInr = dto.maxMoneyDonationInr ?? current.maxMoneyDonationInr;
    if (minInr > maxInr) {
      throw new BadRequestException(
        'Minimum donation amount cannot exceed maximum donation amount.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.systemSetting.update({
        where: { key: 'default' },
        data: {
          ...(dto.allowedUploadTypes !== undefined
            ? {
                allowedUploadTypes: dto.allowedUploadTypes.map((t) =>
                  t.trim().toLowerCase(),
                ),
              }
            : {}),
          ...(dto.maxUploadSizeMb !== undefined
            ? { maxUploadSizeMb: dto.maxUploadSizeMb }
            : {}),
          ...(dto.minMoneyDonationInr !== undefined
            ? { minMoneyDonationInr: dto.minMoneyDonationInr }
            : {}),
          ...(dto.maxMoneyDonationInr !== undefined
            ? { maxMoneyDonationInr: dto.maxMoneyDonationInr }
            : {}),
          ...(dto.maintenanceMode !== undefined
            ? { maintenanceMode: dto.maintenanceMode }
            : {}),
          updatedBy: adminId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          actorRole: UserRole.ADMIN,
          action: 'SYSTEM_SETTINGS_UPDATED',
          entityType: 'SYSTEM_SETTING',
          entityId: updated.id,
          beforeState: {
            maxUploadSizeMb: current.maxUploadSizeMb,
            maintenanceMode: current.maintenanceMode,
          },
          afterState: {
            maxUploadSizeMb: updated.maxUploadSizeMb,
            maintenanceMode: updated.maintenanceMode,
          },
        },
      });

      return updated;
    });
  }
}
