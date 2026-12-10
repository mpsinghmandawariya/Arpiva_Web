import '../../../../shared/enums/donation_status.dart';
import '../../../explore/domain/entities/explore_entities.dart';
import '../../../ngo_discovery/domain/entities/ngo_entity.dart';

enum ItemCondition {
  newItem('NEW', 'New'),
  good('GOOD', 'Good'),
  usable('USABLE', 'Usable');

  const ItemCondition(this.apiValue, this.label);
  final String apiValue;
  final String label;
}

class DonationDraftItem {
  const DonationDraftItem({
    required this.localId,
    required this.categoryId,
    required this.categoryName,
    required this.itemName,
    required this.quantity,
    required this.unit,
    required this.condition,
    this.description,
  });

  final String localId;
  final String categoryId;
  final String categoryName;
  final String itemName;
  final int quantity;
  final String unit;
  final ItemCondition condition;
  final String? description;
}

class UploadedEvidenceEntity {
  const UploadedEvidenceEntity({
    required this.id,
    required this.originalFilename,
    required this.mimeType,
    required this.fileSize,
    required this.url,
    this.localPath,
  });

  final String id;
  final String originalFilename;
  final String mimeType;
  final int fileSize;
  final String url;
  final String? localPath;
}

class SavedAddressEntity {
  const SavedAddressEntity({
    required this.id,
    required this.addressLine,
    required this.city,
    required this.state,
    required this.pincode,
    this.landmark,
    this.contactNumber,
    this.isDefault = false,
  });

  final String id;
  final String addressLine;
  final String? landmark;
  final String city;
  final String state;
  final String pincode;
  final String? contactNumber;
  final bool isDefault;

  String get formattedSummary {
    final parts = [
      addressLine,
      if (landmark != null && landmark!.isNotEmpty) landmark!,
      '$city, $state - $pincode',
    ];
    return parts.join(', ');
  }
}

class CreatedDonationEntity {
  const CreatedDonationEntity({
    required this.id,
    required this.donationCode,
    required this.status,
    required this.ngoName,
    required this.pickupDate,
    required this.pickupTimeSlot,
    required this.itemsCount,
  });

  final String id;
  final String donationCode;
  final DonationStatus status;
  final String ngoName;
  final DateTime pickupDate;
  final String pickupTimeSlot;
  final int itemsCount;
}

class DonationDraftState {
  const DonationDraftState({
    this.selectedCategory,
    this.items = const [],
    this.uploadedPhotos = const [],
    this.selectedAddress,
    this.selectedNgo,
    this.pickupDate,
    this.pickupTimeSlot,
    this.description,
    this.idempotencyKey,
    this.uploadProgress,
    this.isUploading = false,
    this.isSubmitting = false,
    this.errorMessage,
    this.submittedDonation,
  });

  final CategoryEntity? selectedCategory;
  final List<DonationDraftItem> items;
  final List<UploadedEvidenceEntity> uploadedPhotos;
  final SavedAddressEntity? selectedAddress;
  final NgoEntity? selectedNgo;
  final DateTime? pickupDate;
  final String? pickupTimeSlot;
  final String? description;
  final String? idempotencyKey;
  final double? uploadProgress;
  final bool isUploading;
  final bool isSubmitting;
  final String? errorMessage;
  final CreatedDonationEntity? submittedDonation;

  DonationDraftState copyWith({
    CategoryEntity? selectedCategory,
    List<DonationDraftItem>? items,
    List<UploadedEvidenceEntity>? uploadedPhotos,
    SavedAddressEntity? selectedAddress,
    NgoEntity? selectedNgo,
    DateTime? pickupDate,
    String? pickupTimeSlot,
    String? description,
    String? idempotencyKey,
    double? uploadProgress,
    bool clearUploadProgress = false,
    bool? isUploading,
    bool? isSubmitting,
    String? errorMessage,
    bool clearError = false,
    CreatedDonationEntity? submittedDonation,
    bool clearSubmitted = false,
  }) {
    return DonationDraftState(
      selectedCategory: selectedCategory ?? this.selectedCategory,
      items: items ?? this.items,
      uploadedPhotos: uploadedPhotos ?? this.uploadedPhotos,
      selectedAddress: selectedAddress ?? this.selectedAddress,
      selectedNgo: selectedNgo ?? this.selectedNgo,
      pickupDate: pickupDate ?? this.pickupDate,
      pickupTimeSlot: pickupTimeSlot ?? this.pickupTimeSlot,
      description: description ?? this.description,
      idempotencyKey: idempotencyKey ?? this.idempotencyKey,
      uploadProgress:
          clearUploadProgress ? null : (uploadProgress ?? this.uploadProgress),
      isUploading: isUploading ?? this.isUploading,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      submittedDonation: clearSubmitted
          ? null
          : (submittedDonation ?? this.submittedDonation),
    );
  }
}
