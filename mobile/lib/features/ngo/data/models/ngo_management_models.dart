import '../../../../shared/enums/donation_status.dart';
import '../../domain/entities/ngo_management_entities.dart';

class NgoDocumentModel extends NgoDocumentEntity {
  const NgoDocumentModel({
    required super.id,
    required super.documentType,
    required super.originalFilename,
    required super.verificationStatus,
    required super.url,
  });

  factory NgoDocumentModel.fromJson(Map<String, dynamic> json) {
    return NgoDocumentModel(
      id: (json['id'] as String?) ?? '',
      documentType: (json['documentType'] as String?) ?? 'DOCUMENT',
      originalFilename: (json['originalFilename'] as String?) ?? 'document',
      verificationStatus: NgoVerificationStatus.fromApi(
        json['verificationStatus'] as String?,
      ),
      url: (json['url'] as String?) ?? '',
    );
  }
}

class MyNgoProfileModel extends MyNgoProfileEntity {
  const MyNgoProfileModel({
    required super.id,
    required super.organizationName,
    required super.description,
    required super.location,
    required super.acceptedCategories,
    required super.verificationStatus,
    required super.isVerified,
    required super.isActive,
    super.registrationNumber,
    super.organizationType,
    super.establishedDate,
    super.address,
    super.city,
    super.state,
    super.pincode,
    super.website,
    super.imageUrl,
    super.upiId,
    super.upiMerchantName,
    super.contactPerson,
    super.contactEmail,
    super.contactPhone,
    super.rejectionReason,
    super.documents,
  });

  factory MyNgoProfileModel.fromJson(Map<String, dynamic> json) {
    final cats = (json['acceptedCategories'] as List<dynamic>? ?? const [])
        .map((e) => e.toString())
        .toList();
    final docs = (json['documents'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(NgoDocumentModel.fromJson)
        .toList();
    final estRaw = json['establishedDate'] as String?;

    return MyNgoProfileModel(
      id: (json['id'] as String?) ?? '',
      organizationName: (json['organizationName'] as String?) ?? '',
      registrationNumber: json['registrationNumber'] as String?,
      organizationType: json['organizationType'] as String?,
      establishedDate: estRaw != null ? DateTime.tryParse(estRaw) : null,
      description: (json['description'] as String?) ?? '',
      location: (json['location'] as String?) ?? '',
      address: (json['address'] as String?) ?? (json['addressText'] as String?),
      city: json['city'] as String?,
      state: json['state'] as String?,
      pincode: json['pincode'] as String?,
      website: json['website'] as String?,
      imageUrl: json['imageUrl'] as String?,
      upiId: json['upiId'] as String?,
      upiMerchantName: json['upiMerchantName'] as String?,
      contactPerson: json['contactPerson'] as String?,
      contactEmail: json['contactEmail'] as String?,
      contactPhone: json['contactPhone'] as String?,
      acceptedCategories: cats,
      verificationStatus: NgoVerificationStatus.fromApi(
        json['verificationStatus'] as String?,
      ),
      rejectionReason: json['rejectionReason'] as String?,
      isVerified: (json['isVerified'] as bool?) ?? false,
      isActive: (json['isActive'] as bool?) ?? true,
      documents: docs,
    );
  }
}

class NgoRequirementGroupModel extends NgoRequirementGroupEntity {
  const NgoRequirementGroupModel({
    required super.id,
    required super.title,
    required super.status,
    super.description,
    super.items,
  });

  factory NgoRequirementGroupModel.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'] as List<dynamic>? ?? const [];
    final items = rawItems.whereType<Map<String, dynamic>>().map((item) {
      final cat = item['category'];
      final catName = cat is Map<String, dynamic>
          ? (cat['categoryName'] as String?) ?? 'General'
          : 'General';
      return NgoRequirementLineEntity(
        id: (item['id'] as String?) ?? '',
        itemName: (item['itemName'] as String?) ?? '',
        categoryName: catName,
        requiredQuantity: (item['requiredQuantity'] as num?)?.toInt() ?? 0,
        receivedQuantity: (item['receivedQuantity'] as num?)?.toInt() ?? 0,
        unit: (item['unit'] as String?) ?? 'items',
      );
    }).toList();

    return NgoRequirementGroupModel(
      id: (json['id'] as String?) ?? '',
      title: (json['title'] as String?) ?? '',
      status: (json['status'] as String?) ?? 'ACTIVE',
      description: json['description'] as String?,
      items: items,
    );
  }
}

class NgoPickerModel extends NgoPickerEntity {
  const NgoPickerModel({
    required super.id,
    required super.userId,
    required super.fullName,
    required super.mobile,
    required super.city,
    required super.pincode,
    required super.isAvailable,
    required super.isActive,
    required super.isVerified,
    super.email,
    super.addressLine,
    super.activeAssignmentsCount,
  });

  factory NgoPickerModel.fromJson(Map<String, dynamic> json) {
    return NgoPickerModel(
      id: (json['id'] ?? '').toString(),
      userId: (json['userId'] ?? '').toString(),
      fullName: (json['fullName'] ?? 'Picker').toString(),
      email: json['email'] as String?,
      mobile: (json['mobile'] ?? '').toString(),
      addressLine: json['addressLine'] as String?,
      city: (json['city'] ?? '').toString(),
      pincode: (json['pincode'] ?? '').toString(),
      isAvailable: json['isAvailable'] as bool? ?? true,
      isActive: json['isActive'] as bool? ?? true,
      isVerified: json['isVerified'] as bool? ??
          (json['verificationStatus'] == 'VERIFIED'),
      activeAssignmentsCount:
          (json['activeAssignmentsCount'] as num?)?.toInt() ?? 0,
    );
  }
}

class NgoEvidenceFileModel extends NgoEvidenceFileEntity {
  const NgoEvidenceFileModel({
    required super.id,
    required super.evidenceType,
    required super.originalFilename,
    required super.url,
    super.createdAt,
  });

  factory NgoEvidenceFileModel.fromJson(Map<String, dynamic> json) {
    final id = (json['id'] ?? '').toString();
    final createdRaw = json['createdAt'] as String?;
    return NgoEvidenceFileModel(
      id: id,
      evidenceType: (json['evidenceType'] ?? 'ITEM_PHOTO').toString(),
      originalFilename: (json['originalFilename'] ?? 'evidence').toString(),
      url: (json['url'] as String?) ?? '/api/v1/uploads/$id',
      createdAt: createdRaw != null ? DateTime.tryParse(createdRaw) : null,
    );
  }
}

class NgoDistributionRecordModel extends NgoDistributionRecordEntity {
  const NgoDistributionRecordModel({
    required super.id,
    required super.itemName,
    required super.distributedQuantity,
    required super.remainingQuantity,
    required super.unit,
    required super.distributionDate,
    super.donationItemId,
    super.beneficiaryCount,
    super.beneficiarySummary,
    super.remarks,
  });

  factory NgoDistributionRecordModel.fromJson(Map<String, dynamic> json) {
    return NgoDistributionRecordModel(
      id: (json['id'] ?? '').toString(),
      donationItemId: json['donationItemId'] as String?,
      itemName: (json['itemName'] ?? '').toString(),
      distributedQuantity: (json['distributedQuantity'] as num?)?.toInt() ?? 0,
      remainingQuantity: (json['remainingQuantity'] as num?)?.toInt() ?? 0,
      unit: (json['unit'] ?? 'items').toString(),
      beneficiaryCount: (json['beneficiaryCount'] as num?)?.toInt(),
      beneficiarySummary: json['beneficiarySummary'] as String?,
      distributionDate:
          DateTime.tryParse((json['distributionDate'] as String?) ?? '') ??
              DateTime.now(),
      remarks: json['remarks'] as String?,
    );
  }
}

class NgoDashboardStatsModel extends NgoDashboardStatsEntity {
  const NgoDashboardStatsModel({
    super.totalRequests,
    super.pendingRequests,
    super.acceptedDonations,
    super.upcomingPickups,
    super.itemsReceived,
    super.pendingDistribution,
    super.completedDonations,
    super.recentActivities,
  });

  factory NgoDashboardStatsModel.fromJson(Map<String, dynamic> json) {
    final rawAct = json['recentActivities'] as List<dynamic>? ?? const [];
    final activities = rawAct.whereType<Map<String, dynamic>>().map((a) {
      return NgoDashboardActivityEntity(
        id: (a['id'] ?? '').toString(),
        donationId: (a['donationId'] ?? '').toString(),
        donationCode: (a['donationCode'] ?? '').toString(),
        status: DonationStatus.fromApi(a['status'] as String?),
        remarks: a['remarks'] as String?,
        createdAt: DateTime.tryParse((a['createdAt'] as String?) ?? '') ??
            DateTime.now(),
      );
    }).toList();

    return NgoDashboardStatsModel(
      totalRequests: (json['totalRequests'] as num?)?.toInt() ?? 0,
      pendingRequests: (json['pendingRequests'] as num?)?.toInt() ?? 0,
      acceptedDonations: (json['acceptedDonations'] as num?)?.toInt() ?? 0,
      upcomingPickups: (json['upcomingPickups'] as num?)?.toInt() ?? 0,
      itemsReceived: (json['itemsReceived'] as num?)?.toInt() ?? 0,
      pendingDistribution: (json['pendingDistribution'] as num?)?.toInt() ?? 0,
      completedDonations: (json['completedDonations'] as num?)?.toInt() ?? 0,
      recentActivities: activities,
    );
  }
}

class NgoDistributionDonationModel extends NgoDistributionDonationEntity {
  const NgoDistributionDonationModel({
    required super.donation,
    required super.itemsSummary,
    required super.allReconciled,
    required super.distributions,
  });

  factory NgoDistributionDonationModel.fromJson(Map<String, dynamic> json) {
    final donation = NgoIncomingDonationModel.fromJson(json);
    final rawSummary = json['itemsSummary'] as List<dynamic>? ?? const [];
    final itemsSummary = rawSummary.whereType<Map<String, dynamic>>().map((s) {
      return NgoDistributionItemSummary(
        id: (s['id'] ?? '').toString(),
        itemName: (s['itemName'] ?? '').toString(),
        categoryName: (s['categoryName'] ?? 'General').toString(),
        receivedQuantity: (s['receivedQuantity'] as num?)?.toInt() ?? 0,
        distributedQuantity: (s['distributedQuantity'] as num?)?.toInt() ?? 0,
        remainingQuantity: (s['remainingQuantity'] as num?)?.toInt() ?? 0,
        unit: (s['unit'] ?? 'items').toString(),
        condition: (s['condition'] ?? 'GOOD').toString(),
      );
    }).toList();

    final rawDist = json['distributions'] as List<dynamic>? ?? const [];
    final dists = rawDist
        .whereType<Map<String, dynamic>>()
        .map(NgoDistributionRecordModel.fromJson)
        .toList();

    return NgoDistributionDonationModel(
      donation: donation,
      itemsSummary: itemsSummary,
      allReconciled: json['allReconciled'] as bool? ?? false,
      distributions: dists,
    );
  }
}

class NgoReportsModel extends NgoReportsEntity {
  const NgoReportsModel({
    required super.organizationName,
    super.totalDonations,
    super.totalDistributionRecords,
    super.totalDistributedUnits,
    super.totalBeneficiaries,
    super.statusCounts,
    super.categoryTotals,
    super.monthlyTotals,
  });

  factory NgoReportsModel.fromJson(Map<String, dynamic> json) {
    Map<String, int> parseIntMap(dynamic raw) {
      if (raw is! Map) return const {};
      return raw.map(
        (key, value) => MapEntry(key.toString(), (value as num?)?.toInt() ?? 0),
      );
    }

    return NgoReportsModel(
      organizationName: (json['organizationName'] ?? 'NGO').toString(),
      totalDonations: (json['totalDonations'] as num?)?.toInt() ?? 0,
      totalDistributionRecords:
          (json['totalDistributionRecords'] as num?)?.toInt() ?? 0,
      totalDistributedUnits:
          (json['totalDistributedUnits'] as num?)?.toInt() ?? 0,
      totalBeneficiaries: (json['totalBeneficiaries'] as num?)?.toInt() ?? 0,
      statusCounts: parseIntMap(json['statusCounts']),
      categoryTotals: parseIntMap(json['categoryTotals']),
      monthlyTotals: parseIntMap(json['monthlyTotals']),
    );
  }
}

class NgoIncomingDonationModel extends NgoIncomingDonationEntity {
  const NgoIncomingDonationModel({
    required super.id,
    required super.donationCode,
    required super.donorName,
    required super.status,
    required super.pickupDate,
    required super.pickupTimeSlot,
    required super.items,
    super.donorMobile,
    super.pickupAddress,
    super.description,
    super.evidenceCount,
    super.assignedPicker,
    super.evidenceFiles,
    super.statusEvents,
    super.distributions,
  });

  factory NgoIncomingDonationModel.fromJson(Map<String, dynamic> json) {
    final donor = json['donor'] as Map<String, dynamic>?;
    final address = json['address'] as Map<String, dynamic>?;
    final itemsRaw = json['items'] as List<dynamic>? ?? const [];
    final evidenceRaw = json['evidenceFiles'] as List<dynamic>? ?? const [];
    final eventsRaw = json['statusEvents'] as List<dynamic>? ?? const [];
    final distRaw = json['distributions'] as List<dynamic>? ?? const [];
    final pickerRaw = json['assignedPicker'] as Map<String, dynamic>?;

    final items = itemsRaw.whereType<Map<String, dynamic>>().map((item) {
      final cat = item['category'] as Map<String, dynamic>?;
      return NgoIncomingDonationItemEntity(
        itemName: (item['itemName'] as String?) ?? '',
        categoryName: (cat?['categoryName'] as String?) ?? 'General',
        quantity: (item['quantity'] as num?)?.toInt() ?? 0,
        unit: (item['unit'] as String?) ?? 'items',
        condition: (item['condition'] as String?) ?? 'GOOD',
      );
    }).toList();

    final evidenceFiles = evidenceRaw
        .whereType<Map<String, dynamic>>()
        .map(NgoEvidenceFileModel.fromJson)
        .toList();

    final statusEvents = eventsRaw.whereType<Map<String, dynamic>>().map((e) {
      return NgoStatusEventEntity(
        status: DonationStatus.fromApi(e['status'] as String?),
        previousStatus: e['previousStatus'] != null
            ? DonationStatus.fromApi(e['previousStatus'] as String?)
            : null,
        actorRole: e['actorRole'] as String?,
        remarks: e['remarks'] as String?,
        createdAt: DateTime.tryParse((e['createdAt'] as String?) ?? '') ??
            DateTime.now(),
      );
    }).toList();

    final distributions = distRaw
        .whereType<Map<String, dynamic>>()
        .map(NgoDistributionRecordModel.fromJson)
        .toList();

    String? addressSummary;
    if (address != null) {
      addressSummary = [
        address['addressLine'],
        address['city'],
        address['state'],
        address['pincode'],
      ].whereType<String>().where((s) => s.isNotEmpty).join(', ');
    }

    final pickupRaw = json['pickupDate'] as String?;

    return NgoIncomingDonationModel(
      id: (json['id'] as String?) ?? '',
      donationCode: (json['donationCode'] as String?) ?? '',
      donorName: (donor?['fullName'] as String?) ?? 'Donor',
      donorMobile: donor?['mobile'] as String?,
      pickupAddress: addressSummary,
      description: json['description'] as String?,
      status: DonationStatus.fromApi(json['status'] as String?),
      pickupDate: pickupRaw != null
          ? DateTime.tryParse(pickupRaw) ?? DateTime.now()
          : DateTime.now(),
      pickupTimeSlot: (json['pickupTimeSlot'] as String?) ?? '',
      items: items,
      evidenceCount: evidenceFiles.length,
      evidenceFiles: evidenceFiles,
      statusEvents: statusEvents,
      distributions: distributions,
      assignedPicker: pickerRaw == null
          ? null
          : NgoAssignedPickerSummary(
              assignmentId: (pickerRaw['assignmentId'] ?? '').toString(),
              assignmentStatus:
                  (pickerRaw['assignmentStatus'] ?? 'ASSIGNED').toString(),
              pickerId: (pickerRaw['pickerId'] ?? '').toString(),
              fullName: (pickerRaw['fullName'] ?? 'Picker').toString(),
              mobile: pickerRaw['mobile'] as String?,
              city: pickerRaw['city'] as String?,
              isVerified: pickerRaw['isVerified'] as bool? ??
                  (pickerRaw['verificationStatus'] == 'VERIFIED'),
            ),
    );
  }
}
