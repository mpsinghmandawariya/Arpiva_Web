import '../../../../shared/enums/donation_status.dart';
import '../../domain/entities/donation_draft.dart';

class SavedAddressModel extends SavedAddressEntity {
  const SavedAddressModel({
    required super.id,
    required super.addressLine,
    required super.city,
    required super.state,
    required super.pincode,
    super.landmark,
    super.contactNumber,
    super.isDefault,
  });

  factory SavedAddressModel.fromJson(Map<String, dynamic> json) {
    return SavedAddressModel(
      id: (json['id'] as String?) ?? '',
      addressLine: (json['addressLine'] as String?) ?? '',
      landmark: json['landmark'] as String?,
      city: (json['city'] as String?) ?? '',
      state: (json['state'] as String?) ?? '',
      pincode: (json['pincode'] as String?) ?? '',
      contactNumber: json['contactNumber'] as String?,
      isDefault: (json['isDefault'] as bool?) ?? false,
    );
  }
}

class UploadedEvidenceModel extends UploadedEvidenceEntity {
  const UploadedEvidenceModel({
    required super.id,
    required super.originalFilename,
    required super.mimeType,
    required super.fileSize,
    required super.url,
    super.localPath,
  });

  factory UploadedEvidenceModel.fromJson(
    Map<String, dynamic> json, {
    String? localPath,
  }) {
    return UploadedEvidenceModel(
      id: (json['id'] as String?) ?? '',
      originalFilename: (json['originalFilename'] as String?) ?? 'photo.jpg',
      mimeType: (json['mimeType'] as String?) ?? 'image/jpeg',
      fileSize: (json['fileSize'] as num?)?.toInt() ?? 0,
      url: (json['url'] as String?) ?? '',
      localPath: localPath,
    );
  }
}

class CreatedDonationModel extends CreatedDonationEntity {
  const CreatedDonationModel({
    required super.id,
    required super.donationCode,
    required super.status,
    required super.ngoName,
    required super.pickupDate,
    required super.pickupTimeSlot,
    required super.itemsCount,
  });

  factory CreatedDonationModel.fromJson(Map<String, dynamic> json) {
    final ngo = json['ngo'];
    final ngoName = ngo is Map<String, dynamic>
        ? (ngo['organizationName'] as String?) ?? (ngo['name'] as String?) ?? 'Selected NGO'
        : 'Selected NGO';

    final items = json['items'];
    final itemsCount = items is List ? items.length : 1;

    final pickupDateRaw = json['pickupDate'] as String?;
    final pickupDate =
        pickupDateRaw != null ? DateTime.tryParse(pickupDateRaw) ?? DateTime.now() : DateTime.now();

    return CreatedDonationModel(
      id: (json['id'] as String?) ?? '',
      donationCode: (json['donationCode'] as String?) ?? '',
      status: DonationStatus.fromApi(json['status'] as String?),
      ngoName: ngoName,
      pickupDate: pickupDate,
      pickupTimeSlot: (json['pickupTimeSlot'] as String?) ?? '',
      itemsCount: itemsCount,
    );
  }
}
