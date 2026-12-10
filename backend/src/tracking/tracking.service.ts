import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentStatus, UserRole, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class TrackingService {
  constructor(private readonly prisma: PrismaService) {}

  async getDonationTracking(
    donationId: string,
    requesterId: string,
    requesterRole: UserRole,
  ) {
    const donation = await this.prisma.donation.findUnique({
      where: { id: donationId },
      include: {
        donor: {
          select: {
            id: true,
            fullName: true,
          },
        },
        ngo: {
          select: {
            id: true,
            userId: true,
            organizationName: true,
            location: true,
            addressText: true,
            verificationStatus: true,
          },
        },
        address: {
          select: {
            addressLine: true,
            landmark: true,
            city: true,
            state: true,
            pincode: true,
          },
        },
        items: {
          include: {
            category: {
              select: { id: true, categoryName: true },
            },
          },
        },
        evidenceFiles: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            evidenceType: true,
            originalFilename: true,
            mimeType: true,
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
            actor: {
              select: {
                id: true,
                fullName: true,
                role: true,
              },
            },
          },
        },
        assignments: {
          orderBy: { assignedAt: 'desc' },
          include: {
            picker: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                mobile: true,
                city: true,
                verificationStatus: true,
                verifiedAt: true,
                isActive: true,
              },
            },
            pickupJob: true,
          },
        },
      },
    });

    if (!donation) {
      throw new NotFoundException('Donation not found.');
    }

    const isDonor = donation.donorId === requesterId;
    const isNgo = donation.ngo.userId === requesterId;
    const isAdmin = requesterRole === UserRole.ADMIN;
    const isAssignedPicker = (donation.assignments ?? []).some(
      (a) => a.picker?.userId === requesterId,
    );

    if (!isDonor && !isNgo && !isAdmin && !isAssignedPicker) {
      throw new ForbiddenException(
        'You do not have permission to view tracking for this donation.',
      );
    }

    const activeAssignment =
      (donation.assignments ?? []).find(
        (a) => a.status !== AssignmentStatus.CANCELLED,
      ) ?? null;

    const evidenceFiles = (donation.evidenceFiles ?? []).map((file) => ({
      ...file,
      url: `/api/v1/uploads/${file.id}`,
    }));

    const donorVerificationEvent = (donation.statusEvents ?? []).find(
      (ev) =>
        typeof ev.remarks === 'string' &&
        ev.remarks.startsWith('Donor verified picker identity'),
    );

    return {
      donationId: donation.id,
      donationCode: donation.donationCode,
      status: donation.status,
      pickupDate: donation.pickupDate,
      pickupTimeSlot: donation.pickupTimeSlot,
      createdAt: donation.createdAt,
      donorName: donation.donor.fullName,
      ngo: {
        id: donation.ngo.id,
        organizationName: donation.ngo.organizationName,
        location: donation.ngo.location,
        addressText: donation.ngo.addressText,
        isVerified: donation.ngo.verificationStatus === 'VERIFIED',
      },
      pickupAddress: donation.address,
      items: donation.items,
      assignedPicker: activeAssignment
        ? {
            assignmentId: activeAssignment.id,
            assignmentStatus: activeAssignment.status,
            pickerId: activeAssignment.picker.id,
            fullName: activeAssignment.picker.fullName,
            mobile: activeAssignment.picker.mobile,
            city: activeAssignment.picker.city,
            verificationStatus: activeAssignment.picker.verificationStatus,
            isVerified:
              activeAssignment.picker.verificationStatus ===
              VerificationStatus.VERIFIED,
            verifiedAt: activeAssignment.picker.verifiedAt,
            assignedAt: activeAssignment.assignedAt,
            donorVerifiedAt: donorVerificationEvent?.createdAt ?? null,
            donorVerificationRemarks: donorVerificationEvent?.remarks ?? null,
            pickupJob: activeAssignment.pickupJob,
          }
        : null,
      evidenceFiles,
      statusEvents: donation.statusEvents,
    };
  }
}
