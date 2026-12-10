import '../../../../shared/enums/donation_status.dart';
import '../../../ngo/domain/entities/ngo_management_entities.dart';
import '../../domain/entities/picker_entities.dart';

class PickerDocumentModel extends PickerDocumentEntity {
  const PickerDocumentModel({
    required super.id,
    required super.documentType,
    required super.originalFilename,
    required super.verificationStatus,
    required super.url,
  });

  factory PickerDocumentModel.fromJson(Map<String, dynamic> json) {
    return PickerDocumentModel(
      id: (json['id'] ?? '').toString(),
      documentType: (json['documentType'] ?? 'IDENTITY_PROOF').toString(),
      originalFilename: (json['originalFilename'] ?? 'document').toString(),
      verificationStatus: NgoVerificationStatus.fromApi(
        json['verificationStatus'] as String?,
      ),
      url: (json['url'] ?? '').toString(),
    );
  }
}

class PickerProfileModel extends PickerProfileEntity {
  const PickerProfileModel({
    required super.id,
    required super.fullName,
    required super.mobile,
    required super.addressLine,
    required super.city,
    required super.pincode,
    required super.isAvailable,
    required super.isActive,
    required super.verificationStatus,
    required super.isVerified,
    super.rejectionReason,
    super.profileImage,
    super.documents,
    super.dashboard,
  });

  factory PickerProfileModel.fromJson(Map<String, dynamic> json) {
    final docs = (json['documents'] as List<dynamic>? ?? const <dynamic>[])
        .whereType<Map<String, dynamic>>()
        .map(PickerDocumentModel.fromJson)
        .toList();

    final dashMap = json['dashboard'] as Map<String, dynamic>?;
    final dashboard = dashMap == null
        ? const PickerDashboardMetrics()
        : PickerDashboardMetrics(
            newAssignments: (dashMap['newAssignments'] as num?)?.toInt() ?? 0,
            upcomingPickups: (dashMap['upcomingPickups'] as num?)?.toInt() ?? 0,
            todaysPickups: (dashMap['todaysPickups'] as num?)?.toInt() ?? 0,
            pickupsCompleted:
                (dashMap['pickupsCompleted'] as num?)?.toInt() ?? 0,
            deliveriesPending:
                (dashMap['deliveriesPending'] as num?)?.toInt() ?? 0,
            completedDeliveries:
                (dashMap['completedDeliveries'] as num?)?.toInt() ?? 0,
          );

    final verificationStatus = NgoVerificationStatus.fromApi(
      json['verificationStatus'] as String?,
    );

    return PickerProfileModel(
      id: (json['id'] ?? '').toString(),
      fullName: (json['fullName'] ?? '').toString(),
      mobile: (json['mobile'] ?? '').toString(),
      addressLine: (json['addressLine'] ?? '').toString(),
      city: (json['city'] ?? '').toString(),
      pincode: (json['pincode'] ?? '').toString(),
      isAvailable: (json['isAvailable'] as bool?) ?? true,
      isActive: (json['isActive'] as bool?) ?? true,
      verificationStatus: verificationStatus,
      isVerified: (json['isVerified'] as bool?) ??
          verificationStatus == NgoVerificationStatus.verified,
      rejectionReason: json['rejectionReason'] as String?,
      profileImage: json['profileImage'] as String?,
      documents: docs,
      dashboard: dashboard,
    );
  }
}

class PickerAssignmentModel extends PickerAssignmentEntity {
  const PickerAssignmentModel({
    required super.id,
    required super.donationId,
    required super.donationCode,
    required super.status,
    required super.donationStatus,
    required super.donorName,
    required super.ngoName,
    required super.pickupDate,
    required super.pickupTimeSlot,
    super.donorMobile,
    super.pickupAddress,
    super.ngoAddress,
    super.ngoPhone,
    super.pickerName,
    super.pickerId,
    super.cancelReason,
    super.items,
    super.evidenceFiles,
    super.pickupJob,
  });

  factory PickerAssignmentModel.fromJson(Map<String, dynamic> json) {
    final donation = json['donation'] as Map<String, dynamic>? ?? const {};
    final donor = donation['donor'] as Map<String, dynamic>? ?? const {};
    final ngo = donation['ngo'] as Map<String, dynamic>? ?? const {};
    final address = donation['address'] as Map<String, dynamic>?;
    final picker = json['picker'] as Map<String, dynamic>?;
    final job = json['pickupJob'] as Map<String, dynamic>?;

    final addressSummary = address == null
        ? null
        : [
            address['addressLine'],
            address['city'],
            address['state'],
            address['pincode'],
          ]
            .where((e) => e != null && e.toString().trim().isNotEmpty)
            .join(', ');

    final ngoAddr = [ngo['addressText'], ngo['location']]
        .where((e) => e != null && e.toString().trim().isNotEmpty)
        .join(', ');

    final items =
        (donation['items'] as List<dynamic>? ?? const <dynamic>[])
            .whereType<Map<String, dynamic>>()
            .map(
              (item) => AssignmentItemEntity(
                itemName: (item['itemName'] ?? 'Item').toString(),
                categoryName:
                    ((item['category'] as Map<String, dynamic>?)?['categoryName'] ??
                            'General')
                        .toString(),
                quantity: (item['quantity'] as num?)?.toInt() ?? 1,
                unit: (item['unit'] ?? 'unit').toString(),
                condition: (item['condition'] ?? 'GOOD').toString(),
              ),
            )
            .toList();

    final evidence =
        (donation['evidenceFiles'] as List<dynamic>? ?? const <dynamic>[])
            .whereType<Map<String, dynamic>>()
            .map(
              (ev) => AssignmentEvidenceEntity(
                id: (ev['id'] ?? '').toString(),
                evidenceType: (ev['evidenceType'] ?? 'ITEM_PHOTO').toString(),
                originalFilename:
                    (ev['originalFilename'] ?? 'evidence.jpg').toString(),
                url: (ev['url'] ?? '').toString(),
              ),
            )
            .toList();

    DateTime? parseDate(dynamic value) {
      if (value == null) return null;
      return DateTime.tryParse(value.toString());
    }

    return PickerAssignmentModel(
      id: (json['id'] ?? '').toString(),
      donationId: (json['donationId'] ?? donation['id'] ?? '').toString(),
      donationCode: (donation['donationCode'] ?? '').toString(),
      status: AssignmentStatus.fromApi(json['status'] as String?),
      donationStatus: DonationStatus.fromApi(donation['status'] as String?),
      donorName: (donor['fullName'] ?? 'Donor').toString(),
      donorMobile: (address?['contactNumber'] ?? donor['mobile']) as String?,
      pickupAddress: addressSummary?.isEmpty == true ? null : addressSummary,
      ngoName: (ngo['organizationName'] ?? 'Verified NGO').toString(),
      ngoAddress: ngoAddr.isEmpty ? null : ngoAddr,
      ngoPhone: ngo['contactPhone'] as String?,
      pickerName: picker?['fullName'] as String?,
      pickerId: (json['pickerId'] ?? picker?['id']) as String?,
      pickupDate: parseDate(donation['pickupDate']) ?? DateTime.now(),
      pickupTimeSlot: (donation['pickupTimeSlot'] ?? '').toString(),
      cancelReason: json['cancelReason'] as String?,
      items: items,
      evidenceFiles: evidence,
      pickupJob: job == null
          ? const PickupJobTimestamps()
          : PickupJobTimestamps(
              confirmedAt: parseDate(job['confirmedAt']),
              arrivedPickupAt: parseDate(job['arrivedPickupAt']),
              pickedUpAt: parseDate(job['pickedUpAt']),
              inTransitAt: parseDate(job['inTransitAt']),
              arrivedDeliveryAt: parseDate(job['arrivedDeliveryAt']),
              deliveredAt: parseDate(job['deliveredAt']),
              ngoReceiptConfirmedAt: parseDate(job['ngoReceiptConfirmedAt']),
              failureReason: job['failureReason'] as String?,
            ),
    );
  }
}

class AvailablePickupDonationModel extends AvailablePickupDonationEntity {
  const AvailablePickupDonationModel({
    required super.donationId,
    required super.donationCode,
    required super.status,
    required super.donorName,
    required super.ngoName,
    required super.pickupDate,
    required super.pickupTimeSlot,
    super.donorMobile,
    super.pickupAddress,
    super.ngoLocation,
    super.ngoAddress,
    super.items,
    super.evidenceCount,
  });

  factory AvailablePickupDonationModel.fromJson(Map<String, dynamic> json) {
    final donor = json['donor'] as Map<String, dynamic>? ?? const {};
    final ngo = json['ngo'] as Map<String, dynamic>? ?? const {};
    final address = json['address'] as Map<String, dynamic>?;
    final itemsRaw = json['items'] as List<dynamic>? ?? const [];
    final evidenceRaw = json['evidenceFiles'] as List<dynamic>? ?? const [];

    final addressSummary = address == null
        ? null
        : [
            address['addressLine'],
            address['city'],
            address['state'],
            address['pincode'],
          ]
            .where((e) => e != null && e.toString().trim().isNotEmpty)
            .join(', ');

    final items = itemsRaw
        .whereType<Map<String, dynamic>>()
        .map(
          (item) => AssignmentItemEntity(
            itemName: (item['itemName'] ?? 'Item').toString(),
            categoryName:
                ((item['category'] as Map<String, dynamic>?)?['categoryName'] ??
                        'General')
                    .toString(),
            quantity: (item['quantity'] as num?)?.toInt() ?? 1,
            unit: (item['unit'] ?? 'unit').toString(),
            condition: (item['condition'] ?? 'GOOD').toString(),
          ),
        )
        .toList();

    final rawDate = json['pickupDate'] as String?;
    return AvailablePickupDonationModel(
      donationId: (json['id'] ?? '').toString(),
      donationCode: (json['donationCode'] ?? '').toString(),
      status: DonationStatus.fromApi(json['status'] as String?),
      donorName: (donor['fullName'] ?? 'Donor').toString(),
      donorMobile: (address?['contactNumber'] ?? donor['mobile']) as String?,
      pickupAddress: addressSummary?.isEmpty == true ? null : addressSummary,
      ngoName: (ngo['organizationName'] ?? 'Verified NGO').toString(),
      ngoLocation: ngo['location'] as String?,
      ngoAddress: ngo['addressText'] as String?,
      pickupDate: rawDate != null
          ? DateTime.tryParse(rawDate) ?? DateTime.now()
          : DateTime.now(),
      pickupTimeSlot: (json['pickupTimeSlot'] ?? '').toString(),
      items: items,
      evidenceCount: evidenceRaw.length,
    );
  }
}
