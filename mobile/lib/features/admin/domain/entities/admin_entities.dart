class AdminChartPoint {
  const AdminChartPoint({required this.label, required this.value});

  final String label;
  final int value;
}

class AdminDashboardMetrics {
  const AdminDashboardMetrics({
    this.totalDonors = 0,
    this.totalNgos = 0,
    this.totalPickers = 0,
    this.totalPhysicalDonations = 0,
    this.totalMoneyDonations = 0,
    this.pendingNgoVerifications = 0,
    this.pendingPickerVerifications = 0,
    this.pendingAssignments = 0,
    this.activePickups = 0,
    this.activeDeliveries = 0,
    this.completedDonations = 0,
    this.pendingComplaints = 0,
    this.successfulPayments = 0,
    this.failedPayments = 0,
  });

  final int totalDonors;
  final int totalNgos;
  final int totalPickers;
  final int totalPhysicalDonations;
  final int totalMoneyDonations;
  final int pendingNgoVerifications;
  final int pendingPickerVerifications;
  final int pendingAssignments;
  final int activePickups;
  final int activeDeliveries;
  final int completedDonations;
  final int pendingComplaints;
  final int successfulPayments;
  final int failedPayments;
}

class AdminDashboardEntity {
  const AdminDashboardEntity({
    required this.metrics,
    this.donationsByCategory = const [],
    this.donationsByMonth = const [],
    this.donationStatusDistribution = const [],
    this.ngoActivity = const [],
    this.pickerActivity = const [],
  });

  final AdminDashboardMetrics metrics;
  final List<AdminChartPoint> donationsByCategory;
  final List<AdminChartPoint> donationsByMonth;
  final List<AdminChartPoint> donationStatusDistribution;
  final List<AdminChartPoint> ngoActivity;
  final List<AdminChartPoint> pickerActivity;
}

class AdminUserEntity {
  const AdminUserEntity({
    required this.id,
    required this.fullName,
    required this.email,
    required this.role,
    required this.active,
    this.mobile,
    this.suspensionReason,
    this.donationCount = 0,
  });

  final String id;
  final String fullName;
  final String email;
  final String? mobile;
  final String role;
  final bool active;
  final String? suspensionReason;
  final int donationCount;
}

class AdminDonationItemSummary {
  const AdminDonationItemSummary({
    required this.id,
    required this.donationCode,
    required this.donorName,
    required this.ngoName,
    required this.status,
    required this.itemSummary,
    required this.createdAt,
  });

  final String id;
  final String donationCode;
  final String donorName;
  final String ngoName;
  final String status;
  final String itemSummary;
  final DateTime createdAt;
}

class AdminComplaintEntity {
  const AdminComplaintEntity({
    required this.id,
    required this.complaintCode,
    required this.category,
    required this.subject,
    required this.description,
    required this.status,
    required this.filedByName,
    this.internalNotes,
    this.resolutionNotes,
    required this.createdAt,
  });

  final String id;
  final String complaintCode;
  final String category;
  final String subject;
  final String description;
  final String status;
  final String filedByName;
  final String? internalNotes;
  final String? resolutionNotes;
  final DateTime createdAt;
}

class AdminCategoryEntity {
  const AdminCategoryEntity({
    required this.id,
    required this.categoryName,
    required this.isActive,
    this.description,
    this.referencedCount = 0,
  });

  final String id;
  final String categoryName;
  final String? description;
  final bool isActive;
  final int referencedCount;
}

class AdminAuditLogEntity {
  const AdminAuditLogEntity({
    required this.id,
    required this.action,
    required this.entityType,
    required this.entityId,
    required this.actorName,
    required this.createdAt,
    this.details,
  });

  final String id;
  final String action;
  final String entityType;
  final String entityId;
  final String actorName;
  final String? details;
  final DateTime createdAt;
}

class AdminSystemSettingsEntity {
  const AdminSystemSettingsEntity({
    required this.allowedUploadTypes,
    required this.maxUploadSizeMb,
    required this.minMoneyDonationInr,
    required this.maxMoneyDonationInr,
    required this.maintenanceMode,
  });

  final List<String> allowedUploadTypes;
  final int maxUploadSizeMb;
  final int minMoneyDonationInr;
  final int maxMoneyDonationInr;
  final bool maintenanceMode;
}

class AdminReportResultEntity {
  const AdminReportResultEntity({
    required this.type,
    required this.implemented,
    required this.total,
    required this.rows,
    this.message,
  });

  final String type;
  final bool implemented;
  final int total;
  final List<Map<String, dynamic>> rows;
  final String? message;
}

class AdminPlaceholderEntity {
  const AdminPlaceholderEntity({
    required this.implemented,
    required this.message,
    required this.total,
  });

  final bool implemented;
  final String message;
  final int total;
}
