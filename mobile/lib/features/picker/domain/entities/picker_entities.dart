import '../../../../shared/enums/donation_status.dart';
import '../../../ngo/domain/entities/ngo_management_entities.dart';

enum AssignmentStatus {
  assigned('ASSIGNED', 'Assigned'),
  accepted('ACCEPTED', 'Accepted'),
  arrivedPickup('ARRIVED_PICKUP', 'Arrived at Pickup'),
  pickedUp('PICKED_UP', 'Picked Up'),
  inTransit('IN_TRANSIT', 'In Transit'),
  arrivedDelivery('ARRIVED_DELIVERY', 'Arrived at NGO'),
  delivered('DELIVERED', 'Delivered'),
  cancelled('CANCELLED', 'Cancelled'),
  failed('FAILED', 'Failed');

  const AssignmentStatus(this.apiValue, this.label);
  final String apiValue;
  final String label;

  static AssignmentStatus fromApi(String? value) {
    return AssignmentStatus.values.firstWhere(
      (s) => s.apiValue == value?.toUpperCase(),
      orElse: () => AssignmentStatus.assigned,
    );
  }
}

class PickerDocumentEntity {
  const PickerDocumentEntity({
    required this.id,
    required this.documentType,
    required this.originalFilename,
    required this.verificationStatus,
    required this.url,
  });

  final String id;
  final String documentType;
  final String originalFilename;
  final NgoVerificationStatus verificationStatus;
  final String url;
}

class PickerDashboardMetrics {
  const PickerDashboardMetrics({
    this.newAssignments = 0,
    this.upcomingPickups = 0,
    this.todaysPickups = 0,
    this.pickupsCompleted = 0,
    this.deliveriesPending = 0,
    this.completedDeliveries = 0,
  });

  final int newAssignments;
  final int upcomingPickups;
  final int todaysPickups;
  final int pickupsCompleted;
  final int deliveriesPending;
  final int completedDeliveries;
}

class PickerProfileEntity {
  const PickerProfileEntity({
    required this.id,
    required this.fullName,
    required this.mobile,
    required this.addressLine,
    required this.city,
    required this.pincode,
    required this.isAvailable,
    required this.isActive,
    required this.verificationStatus,
    required this.isVerified,
    this.rejectionReason,
    this.profileImage,
    this.documents = const [],
    this.dashboard = const PickerDashboardMetrics(),
  });

  final String id;
  final String fullName;
  final String mobile;
  final String addressLine;
  final String city;
  final String pincode;
  final bool isAvailable;
  final bool isActive;
  final NgoVerificationStatus verificationStatus;
  final bool isVerified;
  final String? rejectionReason;
  final String? profileImage;
  final List<PickerDocumentEntity> documents;
  final PickerDashboardMetrics dashboard;
}

class AssignmentItemEntity {
  const AssignmentItemEntity({
    required this.itemName,
    required this.categoryName,
    required this.quantity,
    required this.unit,
    required this.condition,
  });

  final String itemName;
  final String categoryName;
  final int quantity;
  final String unit;
  final String condition;
}

class AssignmentEvidenceEntity {
  const AssignmentEvidenceEntity({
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

class PickupJobTimestamps {
  const PickupJobTimestamps({
    this.confirmedAt,
    this.arrivedPickupAt,
    this.pickedUpAt,
    this.inTransitAt,
    this.arrivedDeliveryAt,
    this.deliveredAt,
    this.ngoReceiptConfirmedAt,
    this.failureReason,
  });

  final DateTime? confirmedAt;
  final DateTime? arrivedPickupAt;
  final DateTime? pickedUpAt;
  final DateTime? inTransitAt;
  final DateTime? arrivedDeliveryAt;
  final DateTime? deliveredAt;
  final DateTime? ngoReceiptConfirmedAt;
  final String? failureReason;
}

class PickerAssignmentEntity {
  const PickerAssignmentEntity({
    required this.id,
    required this.donationId,
    required this.donationCode,
    required this.status,
    required this.donationStatus,
    required this.donorName,
    required this.ngoName,
    required this.pickupDate,
    required this.pickupTimeSlot,
    this.donorMobile,
    this.pickupAddress,
    this.ngoAddress,
    this.ngoPhone,
    this.pickerName,
    this.pickerId,
    this.cancelReason,
    this.items = const [],
    this.evidenceFiles = const [],
    this.pickupJob = const PickupJobTimestamps(),
  });

  final String id;
  final String donationId;
  final String donationCode;
  final AssignmentStatus status;
  final DonationStatus donationStatus;
  final String donorName;
  final String? donorMobile;
  final String? pickupAddress;
  final String ngoName;
  final String? ngoAddress;
  final String? ngoPhone;
  final String? pickerName;
  final String? pickerId;
  final DateTime pickupDate;
  final String pickupTimeSlot;
  final String? cancelReason;
  final List<AssignmentItemEntity> items;
  final List<AssignmentEvidenceEntity> evidenceFiles;
  final PickupJobTimestamps pickupJob;
}

class AvailablePickupDonationEntity {
  const AvailablePickupDonationEntity({
    required this.donationId,
    required this.donationCode,
    required this.status,
    required this.donorName,
    required this.ngoName,
    required this.pickupDate,
    required this.pickupTimeSlot,
    this.donorMobile,
    this.pickupAddress,
    this.ngoLocation,
    this.ngoAddress,
    this.items = const [],
    this.evidenceCount = 0,
  });

  final String donationId;
  final String donationCode;
  final DonationStatus status;
  final String donorName;
  final String? donorMobile;
  final String? pickupAddress;
  final String ngoName;
  final String? ngoLocation;
  final String? ngoAddress;
  final DateTime pickupDate;
  final String pickupTimeSlot;
  final List<AssignmentItemEntity> items;
  final int evidenceCount;
}
