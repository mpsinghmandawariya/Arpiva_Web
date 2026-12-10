import '../../../../shared/enums/donation_status.dart';
import '../../domain/entities/donation_record_entity.dart';

class DonationRecordModel extends DonationRecordEntity {
  const DonationRecordModel({
    required super.id,
    required super.donationCode,
    required super.itemName,
    required super.submittedAt,
    required super.status,
    super.itemImageUrl,
    super.ngoName,
    super.quantityLabel,
    super.description,
    super.pickerName,
    super.assignedPicker,
    super.pickupSummary,
    super.evidenceCount,
  });

  factory DonationRecordModel.fromJson(Map<String, dynamic> json) {
    final items = json['items'];
    String? firstItemName;
    String? firstQuantity;

    if (items is List && items.isNotEmpty && items.first is Map<String, dynamic>) {
      final first = items.first as Map<String, dynamic>;
      firstItemName = first['itemName'] as String?;
      if (items.length > 1 && firstItemName != null) {
        firstItemName = '$firstItemName (+${items.length - 1} more)';
      }
      final qty = first['quantity'];
      final unit = first['unit'] as String?;
      if (qty != null) {
        firstQuantity = '$qty ${unit ?? 'items'}'.trim();
      }
    }

    final evidenceFiles = json['evidenceFiles'];
    final evidenceList = evidenceFiles is List
        ? evidenceFiles.whereType<Map<String, dynamic>>().toList()
        : const <Map<String, dynamic>>[];
    final evidenceCount = evidenceList.length;
    String? firstItemPhotoUrl;
    for (final ev in evidenceList) {
      if (ev['url'] is String && (ev['url'] as String).isNotEmpty) {
        firstItemPhotoUrl ??= ev['url'] as String;
        if (ev['evidenceType'] == 'ITEM_PHOTO') {
          firstItemPhotoUrl = ev['url'] as String;
          break;
        }
      }
    }

    final ngo = json['ngo'];
    final ngoName = ngo is Map<String, dynamic>
        ? (ngo['organizationName'] as String?) ?? (ngo['name'] as String?)
        : json['ngoName'] as String?;

    final address = json['address'];
    String? pickupSummary;
    if (address is Map<String, dynamic>) {
      final line = address['addressLine'] as String?;
      final city = address['city'] as String?;
      final slot = json['pickupTimeSlot'] as String?;
      pickupSummary = [
        if (line != null) line,
        if (city != null) city,
        if (slot != null) '($slot)',
      ].join(', ');
    }

    final assignedRaw = json['assignedPicker'] as Map<String, dynamic>?;
    final assignedPicker =
        assignedRaw == null ? null : _parseAssignedPicker(assignedRaw);

    final createdAtRaw = json['createdAt'] as String?;
    final submittedAt = createdAtRaw != null
        ? DateTime.tryParse(createdAtRaw) ?? DateTime.now()
        : DateTime.now();

    return DonationRecordModel(
      id: (json['id'] as String?) ?? '',
      donationCode:
          (json['donationCode'] as String?) ?? (json['id'] as String?) ?? '',
      itemName:
          (json['itemName'] as String?) ?? firstItemName ?? 'Donation Item',
      submittedAt: submittedAt,
      status: DonationStatus.fromApi(json['status'] as String?),
      itemImageUrl:
          (json['itemImageUrl'] as String?) ?? firstItemPhotoUrl,
      ngoName: ngoName,
      quantityLabel: (json['quantityLabel'] as String?) ?? firstQuantity,
      description: json['description'] as String?,
      pickerName:
          (json['pickerName'] as String?) ?? assignedPicker?.fullName,
      assignedPicker: assignedPicker,
      pickupSummary: pickupSummary,
      evidenceCount: evidenceCount,
    );
  }

  static AssignedPickerSummary _parseAssignedPicker(Map<String, dynamic> json) {
    DateTime? parseDt(dynamic value) =>
        value == null ? null : DateTime.tryParse(value.toString());

    return AssignedPickerSummary(
      assignmentId: (json['assignmentId'] ?? '').toString(),
      assignmentStatus: (json['assignmentStatus'] ?? 'ASSIGNED').toString(),
      pickerId: (json['pickerId'] ?? '').toString(),
      fullName: (json['fullName'] ?? 'Verified Picker').toString(),
      mobile: json['mobile'] as String?,
      city: json['city'] as String?,
      isVerified: json['isVerified'] as bool? ??
          (json['verificationStatus'] == 'VERIFIED'),
      verifiedAt: parseDt(json['verifiedAt']),
      assignedAt: parseDt(json['assignedAt']),
      donorVerifiedAt: parseDt(json['donorVerifiedAt']),
      donorVerificationRemarks: json['donorVerificationRemarks'] as String?,
    );
  }
}

class DonationTrackingModel extends DonationTrackingEntity {
  const DonationTrackingModel({
    required super.donationId,
    required super.donationCode,
    required super.status,
    required super.pickupDate,
    required super.pickupTimeSlot,
    super.ngoName,
    super.ngoLocation,
    super.ngoVerified,
    super.assignedPicker,
    super.evidenceFiles,
    super.statusEvents,
  });

  factory DonationTrackingModel.fromJson(Map<String, dynamic> json) {
    final ngo = json['ngo'] as Map<String, dynamic>?;
    final assignedRaw = json['assignedPicker'] as Map<String, dynamic>?;
    final evRaw = json['evidenceFiles'] as List<dynamic>? ?? const [];
    final eventsRaw = json['statusEvents'] as List<dynamic>? ?? const [];

    return DonationTrackingModel(
      donationId: (json['donationId'] ?? json['id'] ?? '').toString(),
      donationCode: (json['donationCode'] ?? '').toString(),
      status: DonationStatus.fromApi(json['status'] as String?),
      pickupDate: DateTime.tryParse((json['pickupDate'] ?? '').toString()) ??
          DateTime.now(),
      pickupTimeSlot: (json['pickupTimeSlot'] ?? '').toString(),
      ngoName: ngo?['organizationName'] as String?,
      ngoLocation: ngo?['location'] as String?,
      ngoVerified: ngo?['isVerified'] as bool? ?? false,
      assignedPicker: assignedRaw == null
          ? null
          : DonationRecordModel._parseAssignedPicker(assignedRaw),
      evidenceFiles: evRaw
          .whereType<Map<String, dynamic>>()
          .map(
            (ev) => TrackingEvidenceEntity(
              id: (ev['id'] ?? '').toString(),
              evidenceType: (ev['evidenceType'] ?? 'ITEM_PHOTO').toString(),
              originalFilename:
                  (ev['originalFilename'] ?? 'evidence.jpg').toString(),
              url: (ev['url'] ?? '').toString(),
            ),
          )
          .toList(),
      statusEvents: eventsRaw.whereType<Map<String, dynamic>>().map((ev) {
        final actor = ev['actor'] as Map<String, dynamic>?;
        return TrackingTimelineEventEntity(
          id: (ev['id'] ?? '').toString(),
          status: DonationStatus.fromApi(ev['status'] as String?),
          createdAt: DateTime.tryParse((ev['createdAt'] ?? '').toString()) ??
              DateTime.now(),
          remarks: ev['remarks'] as String?,
          actorName: actor?['fullName'] as String?,
          actorRole: (ev['actorRole'] ?? actor?['role']) as String?,
        );
      }).toList(),
    );
  }
}
