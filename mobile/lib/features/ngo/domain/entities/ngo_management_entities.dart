import '../../../../shared/enums/donation_status.dart';

enum NgoVerificationStatus {
  pending('PENDING', 'Pending Verification'),
  verified('VERIFIED', 'Verified'),
  moreInfoRequired('MORE_INFO_REQUIRED', 'Info Requested'),
  rejected('REJECTED', 'Rejected');

  const NgoVerificationStatus(this.apiValue, this.label);
  final String apiValue;
  final String label;

  static NgoVerificationStatus fromApi(String? value) {
    return NgoVerificationStatus.values.firstWhere(
      (s) => s.apiValue == value?.toUpperCase(),
      orElse: () => NgoVerificationStatus.pending,
    );
  }
}

class NgoDocumentEntity {
  const NgoDocumentEntity({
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

class MyNgoProfileEntity {
  const MyNgoProfileEntity({
    required this.id,
    required this.organizationName,
    required this.description,
    required this.location,
    required this.acceptedCategories,
    required this.verificationStatus,
    required this.isVerified,
    required this.isActive,
    this.registrationNumber,
    this.organizationType,
    this.establishedDate,
    this.address,
    this.city,
    this.state,
    this.pincode,
    this.website,
    this.imageUrl,
    this.upiId,
    this.upiMerchantName,
    this.contactPerson,
    this.contactEmail,
    this.contactPhone,
    this.rejectionReason,
    this.documents = const [],
  });

  final String id;
  final String organizationName;
  final String? registrationNumber;
  final String? organizationType;
  final DateTime? establishedDate;
  final String description;
  final String location;
  final String? address;
  final String? city;
  final String? state;
  final String? pincode;
  final String? website;
  final String? imageUrl;
  final String? upiId;
  final String? upiMerchantName;
  final String? contactPerson;
  final String? contactEmail;
  final String? contactPhone;
  final List<String> acceptedCategories;
  final NgoVerificationStatus verificationStatus;
  final String? rejectionReason;
  final bool isVerified;
  final bool isActive;
  final List<NgoDocumentEntity> documents;
}

class NgoRequirementGroupEntity {
  const NgoRequirementGroupEntity({
    required this.id,
    required this.title,
    required this.status,
    this.description,
    this.items = const [],
  });

  final String id;
  final String title;
  final String status;
  final String? description;
  final List<NgoRequirementLineEntity> items;
}

class NgoRequirementLineEntity {
  const NgoRequirementLineEntity({
    required this.id,
    required this.itemName,
    required this.categoryName,
    required this.requiredQuantity,
    required this.receivedQuantity,
    required this.unit,
  });

  final String id;
  final String itemName;
  final String categoryName;
  final int requiredQuantity;
  final int receivedQuantity;
  final String unit;
}

class NgoIncomingDonationItemEntity {
  const NgoIncomingDonationItemEntity({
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

class NgoAssignedPickerSummary {
  const NgoAssignedPickerSummary({
    required this.assignmentId,
    required this.assignmentStatus,
    required this.pickerId,
    required this.fullName,
    this.mobile,
    this.city,
    this.isVerified = false,
  });

  final String assignmentId;
  final String assignmentStatus;
  final String pickerId;
  final String fullName;
  final String? mobile;
  final String? city;
  final bool isVerified;
}

class NgoPickerEntity {
  const NgoPickerEntity({
    required this.id,
    required this.userId,
    required this.fullName,
    required this.mobile,
    required this.city,
    required this.pincode,
    required this.isAvailable,
    required this.isActive,
    required this.isVerified,
    this.email,
    this.addressLine,
    this.activeAssignmentsCount = 0,
  });

  final String id;
  final String userId;
  final String fullName;
  final String? email;
  final String mobile;
  final String? addressLine;
  final String city;
  final String pincode;
  final bool isAvailable;
  final bool isActive;
  final bool isVerified;
  final int activeAssignmentsCount;
}

class NgoEvidenceFileEntity {
  const NgoEvidenceFileEntity({
    required this.id,
    required this.evidenceType,
    required this.originalFilename,
    required this.url,
    this.createdAt,
  });

  final String id;
  final String evidenceType;
  final String originalFilename;
  final String url;
  final DateTime? createdAt;
}

class NgoStatusEventEntity {
  const NgoStatusEventEntity({
    required this.status,
    required this.createdAt,
    this.previousStatus,
    this.actorRole,
    this.remarks,
  });

  final DonationStatus status;
  final DonationStatus? previousStatus;
  final String? actorRole;
  final String? remarks;
  final DateTime createdAt;
}

class NgoDistributionItemSummary {
  const NgoDistributionItemSummary({
    required this.id,
    required this.itemName,
    required this.categoryName,
    required this.receivedQuantity,
    required this.distributedQuantity,
    required this.remainingQuantity,
    required this.unit,
    required this.condition,
  });

  final String id;
  final String itemName;
  final String categoryName;
  final int receivedQuantity;
  final int distributedQuantity;
  final int remainingQuantity;
  final String unit;
  final String condition;
}

class NgoDistributionRecordEntity {
  const NgoDistributionRecordEntity({
    required this.id,
    required this.itemName,
    required this.distributedQuantity,
    required this.remainingQuantity,
    required this.unit,
    required this.distributionDate,
    this.donationItemId,
    this.beneficiaryCount,
    this.beneficiarySummary,
    this.remarks,
  });

  final String id;
  final String? donationItemId;
  final String itemName;
  final int distributedQuantity;
  final int remainingQuantity;
  final String unit;
  final int? beneficiaryCount;
  final String? beneficiarySummary;
  final DateTime distributionDate;
  final String? remarks;
}

class NgoDistributionDonationEntity {
  const NgoDistributionDonationEntity({
    required this.donation,
    required this.itemsSummary,
    required this.allReconciled,
    required this.distributions,
  });

  final NgoIncomingDonationEntity donation;
  final List<NgoDistributionItemSummary> itemsSummary;
  final bool allReconciled;
  final List<NgoDistributionRecordEntity> distributions;
}

class NgoDashboardActivityEntity {
  const NgoDashboardActivityEntity({
    required this.id,
    required this.donationId,
    required this.donationCode,
    required this.status,
    required this.createdAt,
    this.remarks,
  });

  final String id;
  final String donationId;
  final String donationCode;
  final DonationStatus status;
  final String? remarks;
  final DateTime createdAt;
}

class NgoDashboardStatsEntity {
  const NgoDashboardStatsEntity({
    this.totalRequests = 0,
    this.pendingRequests = 0,
    this.acceptedDonations = 0,
    this.upcomingPickups = 0,
    this.itemsReceived = 0,
    this.pendingDistribution = 0,
    this.completedDonations = 0,
    this.recentActivities = const [],
  });

  final int totalRequests;
  final int pendingRequests;
  final int acceptedDonations;
  final int upcomingPickups;
  final int itemsReceived;
  final int pendingDistribution;
  final int completedDonations;
  final List<NgoDashboardActivityEntity> recentActivities;
}

class NgoReportsEntity {
  const NgoReportsEntity({
    required this.organizationName,
    this.totalDonations = 0,
    this.totalDistributionRecords = 0,
    this.totalDistributedUnits = 0,
    this.totalBeneficiaries = 0,
    this.statusCounts = const {},
    this.categoryTotals = const {},
    this.monthlyTotals = const {},
  });

  final String organizationName;
  final int totalDonations;
  final int totalDistributionRecords;
  final int totalDistributedUnits;
  final int totalBeneficiaries;
  final Map<String, int> statusCounts;
  final Map<String, int> categoryTotals;
  final Map<String, int> monthlyTotals;
}

class NgoIncomingDonationEntity {
  const NgoIncomingDonationEntity({
    required this.id,
    required this.donationCode,
    required this.donorName,
    required this.status,
    required this.pickupDate,
    required this.pickupTimeSlot,
    required this.items,
    this.donorMobile,
    this.pickupAddress,
    this.description,
    this.evidenceCount = 0,
    this.assignedPicker,
    this.evidenceFiles = const [],
    this.statusEvents = const [],
    this.distributions = const [],
  });

  final String id;
  final String donationCode;
  final String donorName;
  final String? donorMobile;
  final String? pickupAddress;
  final String? description;
  final DonationStatus status;
  final DateTime pickupDate;
  final String pickupTimeSlot;
  final List<NgoIncomingDonationItemEntity> items;
  final int evidenceCount;
  final NgoAssignedPickerSummary? assignedPicker;
  final List<NgoEvidenceFileEntity> evidenceFiles;
  final List<NgoStatusEventEntity> statusEvents;
  final List<NgoDistributionRecordEntity> distributions;
}
