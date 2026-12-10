import '../../../../shared/enums/donation_status.dart';

enum DonationHistoryBucket {
  pending('Pending'),
  active('Active'),
  completed('Completed');

  const DonationHistoryBucket(this.label);
  final String label;
}

class AssignedPickerSummary {
  const AssignedPickerSummary({
    required this.assignmentId,
    required this.assignmentStatus,
    required this.pickerId,
    required this.fullName,
    this.mobile,
    this.city,
    this.isVerified = false,
    this.verifiedAt,
    this.assignedAt,
    this.donorVerifiedAt,
    this.donorVerificationRemarks,
  });

  final String assignmentId;
  final String assignmentStatus;
  final String pickerId;
  final String fullName;
  final String? mobile;
  final String? city;
  final bool isVerified;
  final DateTime? verifiedAt;
  final DateTime? assignedAt;
  final DateTime? donorVerifiedAt;
  final String? donorVerificationRemarks;
}

class TrackingTimelineEventEntity {
  const TrackingTimelineEventEntity({
    required this.id,
    required this.status,
    required this.createdAt,
    this.remarks,
    this.actorName,
    this.actorRole,
  });

  final String id;
  final DonationStatus status;
  final DateTime createdAt;
  final String? remarks;
  final String? actorName;
  final String? actorRole;
}

class TrackingEvidenceEntity {
  const TrackingEvidenceEntity({
    required this.id,
    required this.evidenceType,
    required this.originalFilename,
    required this.url,
  });

  final String id;
  final String evidenceType;
  final String originalFilename;
  final String url;
}

class DonationTrackingEntity {
  const DonationTrackingEntity({
    required this.donationId,
    required this.donationCode,
    required this.status,
    required this.pickupDate,
    required this.pickupTimeSlot,
    this.ngoName,
    this.ngoLocation,
    this.ngoVerified = false,
    this.assignedPicker,
    this.evidenceFiles = const [],
    this.statusEvents = const [],
  });

  final String donationId;
  final String donationCode;
  final DonationStatus status;
  final DateTime pickupDate;
  final String pickupTimeSlot;
  final String? ngoName;
  final String? ngoLocation;
  final bool ngoVerified;
  final AssignedPickerSummary? assignedPicker;
  final List<TrackingEvidenceEntity> evidenceFiles;
  final List<TrackingTimelineEventEntity> statusEvents;
}

class DonationRecordEntity {
  const DonationRecordEntity({
    required this.id,
    required this.donationCode,
    required this.itemName,
    required this.submittedAt,
    required this.status,
    this.itemImageUrl,
    this.ngoName,
    this.quantityLabel,
    this.description,
    this.pickerName,
    this.assignedPicker,
    this.pickupSummary,
    this.evidenceCount = 0,
  });

  final String id;
  final String donationCode;
  final String itemName;
  final DateTime submittedAt;
  final DonationStatus status;
  final String? itemImageUrl;
  final String? ngoName;
  final String? quantityLabel;
  final String? description;
  final String? pickerName;
  final AssignedPickerSummary? assignedPicker;
  final String? pickupSummary;
  final int evidenceCount;

  DonationHistoryBucket get bucket {
    switch (status) {
      case DonationStatus.draft:
      case DonationStatus.pending:
        return DonationHistoryBucket.pending;
      case DonationStatus.accepted:
      case DonationStatus.pickerAssigned:
      case DonationStatus.pickedUp:
      case DonationStatus.inTransit:
      case DonationStatus.delivered:
      case DonationStatus.receiptConfirmed:
      case DonationStatus.distributed:
        return DonationHistoryBucket.active;
      case DonationStatus.completed:
      case DonationStatus.rejected:
      case DonationStatus.cancelled:
      case DonationStatus.failedPickup:
        return DonationHistoryBucket.completed;
    }
  }
}
