import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentStatus, EvidenceType, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import { RegisterPickerDto, UpdatePickerDto } from './dto/picker.dto';

@Injectable()
export class PickersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  async registerForUser(userId: string, dto: RegisterPickerDto) {
    const existing = await this.prisma.pickerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'A picker profile is already registered for this account.',
      );
    }

    const created = await this.prisma.pickerProfile.create({
      data: {
        userId,
        fullName: dto.fullName.trim(),
        mobile: dto.mobile.trim(),
        addressLine: dto.addressLine.trim(),
        city: dto.city.trim(),
        pincode: dto.pincode.trim(),
        verificationStatus: VerificationStatus.PENDING,
        isAvailable: true,
        isActive: true,
      },
      include: {
        documents: { orderBy: { uploadedAt: 'desc' } },
      },
    });

    return this.formatPicker(created);
  }

  async getMyPicker(userId: string) {
    const picker = await this.prisma.pickerProfile.findUnique({
      where: { userId },
      include: {
        documents: { orderBy: { uploadedAt: 'desc' } },
        assignments: {
          orderBy: { assignedAt: 'desc' },
          include: {
            donation: {
              select: {
                id: true,
                donationCode: true,
                pickupDate: true,
                pickupTimeSlot: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!picker) {
      return null;
    }

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
    const assignments = picker.assignments ?? [];

    const activePickupStatuses: AssignmentStatus[] = [
      AssignmentStatus.ASSIGNED,
      AssignmentStatus.ACCEPTED,
      AssignmentStatus.ARRIVED_PICKUP,
    ];
    const deliveryPendingStatuses: AssignmentStatus[] = [
      AssignmentStatus.PICKED_UP,
      AssignmentStatus.IN_TRANSIT,
      AssignmentStatus.ARRIVED_DELIVERY,
    ];

    const dashboard = {
      newAssignments: assignments.filter(
        (a) => a.status === AssignmentStatus.ASSIGNED,
      ).length,
      upcomingPickups: assignments.filter((a) =>
        activePickupStatuses.includes(a.status),
      ).length,
      todaysPickups: assignments.filter((a) => {
        if (!activePickupStatuses.includes(a.status)) return false;
        const dt = new Date(a.donation.pickupDate);
        return dt >= startOfDay && dt < endOfDay;
      }).length,
      pickupsCompleted: assignments.filter(
        (a) =>
          deliveryPendingStatuses.includes(a.status) ||
          a.status === AssignmentStatus.DELIVERED,
      ).length,
      deliveriesPending: assignments.filter((a) =>
        deliveryPendingStatuses.includes(a.status),
      ).length,
      completedDeliveries: assignments.filter(
        (a) => a.status === AssignmentStatus.DELIVERED,
      ).length,
      recentActivity: assignments.slice(0, 5).map((a) => ({
        assignmentId: a.id,
        donationId: a.donation.id,
        donationCode: a.donation.donationCode,
        assignmentStatus: a.status,
        donationStatus: a.donation.status,
        assignedAt: a.assignedAt,
      })),
    };

    return {
      ...this.formatPicker(picker),
      dashboard,
    };
  }

  async updateMyPicker(userId: string, dto: UpdatePickerDto) {
    const picker = await this.requirePickerByUser(userId);
    const updated = await this.prisma.pickerProfile.update({
      where: { id: picker.id },
      data: {
        fullName: dto.fullName?.trim(),
        mobile: dto.mobile?.trim(),
        addressLine: dto.addressLine?.trim(),
        city: dto.city?.trim(),
        pincode: dto.pincode?.trim(),
      },
      include: {
        documents: { orderBy: { uploadedAt: 'desc' } },
      },
    });

    return this.formatPicker(updated);
  }

  async getMyVerification(userId: string) {
    const picker = await this.requirePickerByUser(userId);
    const full = await this.prisma.pickerProfile.findUniqueOrThrow({
      where: { id: picker.id },
      include: { documents: { orderBy: { uploadedAt: 'desc' } } },
    });

    return {
      pickerId: full.id,
      verificationStatus: full.verificationStatus,
      isVerified: full.verificationStatus === VerificationStatus.VERIFIED,
      isActive: full.isActive,
      rejectionReason: full.rejectionReason,
      verifiedAt: full.verifiedAt,
      documents: full.documents.map((doc) => ({
        ...doc,
        url: `/api/v1/pickers/me/documents/${doc.id}`,
      })),
    };
  }

  async updateAvailability(userId: string, isAvailable: boolean) {
    const picker = await this.requirePickerByUser(userId);
    const updated = await this.prisma.pickerProfile.update({
      where: { id: picker.id },
      data: { isAvailable },
      include: {
        documents: { orderBy: { uploadedAt: 'desc' } },
      },
    });
    return this.formatPicker(updated);
  }

  async uploadMyDocument(
    userId: string,
    documentType: string | undefined,
    file: Express.Multer.File | undefined,
  ) {
    if (!documentType || documentType.trim().length < 2) {
      throw new BadRequestException('Please specify a valid documentType.');
    }
    const picker = await this.requirePickerByUser(userId);
    return this.uploadsService.savePickerDocument(file, picker.id, documentType);
  }

  async uploadProfilePhoto(
    userId: string,
    file: Express.Multer.File | undefined,
  ) {
    const picker = await this.requirePickerByUser(userId);
    const saved = await this.uploadsService.saveEvidencePhoto(
      file,
      userId,
      EvidenceType.ITEM_PHOTO,
      'profiles',
    );
    const updated = await this.prisma.pickerProfile.update({
      where: { id: picker.id },
      data: { profileImage: saved.url },
      include: {
        documents: { orderBy: { uploadedAt: 'desc' } },
      },
    });
    return this.formatPicker(updated);
  }

  async requirePickerByUser(userId: string) {
    const picker = await this.prisma.pickerProfile.findUnique({
      where: { userId },
    });
    if (!picker) {
      throw new NotFoundException('Picker profile not registered yet.');
    }
    return picker;
  }

  private formatPicker(picker: any) {
    const { assignments: _assignments, ...rest } = picker;
    return {
      ...rest,
      isVerified: picker.verificationStatus === VerificationStatus.VERIFIED,
      documents: (picker.documents ?? []).map((doc: any) => ({
        ...doc,
        url: `/api/v1/pickers/me/documents/${doc.id}`,
      })),
    };
  }
}
