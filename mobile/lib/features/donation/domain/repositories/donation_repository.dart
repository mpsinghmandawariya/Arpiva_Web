import 'dart:typed_data';

import '../../../explore/domain/entities/explore_entities.dart';
import '../entities/donation_draft.dart';

abstract class DonationRepository {
  Future<List<CategoryEntity>> getCategories();

  Future<List<SavedAddressEntity>> getAddresses();

  Future<SavedAddressEntity> createAddress({
    required String addressLine,
    String? landmark,
    required String city,
    required String state,
    required String pincode,
    String? contactNumber,
    bool isDefault = false,
  });

  Future<UploadedEvidenceEntity> uploadItemPhoto({
    required String filePath,
    Uint8List? bytes,
    String? filename,
    void Function(double progress)? onProgress,
  });

  Future<CreatedDonationEntity> createDonation(DonationDraftState draft);

  Future<void> cancelDonation(String id);
}
