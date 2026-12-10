import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/network/dio_client.dart';
import '../../../explore/domain/entities/explore_entities.dart';
import '../../../ngo_discovery/domain/entities/ngo_entity.dart';
import '../../../ngo_discovery/presentation/providers/ngo_discovery_provider.dart';
import '../../data/datasources/donation_remote_datasource.dart';
import '../../data/repositories/donation_repository_impl.dart';
import '../../domain/entities/donation_draft.dart';
import '../../domain/repositories/donation_repository.dart';
import '../../domain/usecases/create_address.dart';
import '../../domain/usecases/create_donation.dart';
import '../../domain/usecases/get_addresses.dart';
import '../../domain/usecases/upload_evidence_image.dart';

final donationRemoteDataSourceProvider = Provider<DonationRemoteDataSource>((ref) {
  return DonationRemoteDataSource(ref.watch(dioClientProvider));
});

final donationRepositoryProvider = Provider<DonationRepository>((ref) {
  return DonationRepositoryImpl(ref.watch(donationRemoteDataSourceProvider));
});

final getAddressesUseCaseProvider = Provider<GetAddressesUseCase>((ref) {
  return GetAddressesUseCase(ref.watch(donationRepositoryProvider));
});

final createAddressUseCaseProvider = Provider<CreateAddressUseCase>((ref) {
  return CreateAddressUseCase(ref.watch(donationRepositoryProvider));
});

final uploadEvidenceImageUseCaseProvider = Provider<UploadEvidenceImageUseCase>((ref) {
  return UploadEvidenceImageUseCase(ref.watch(donationRepositoryProvider));
});

final createDonationUseCaseProvider = Provider<CreateDonationUseCase>((ref) {
  return CreateDonationUseCase(ref.watch(donationRepositoryProvider));
});

final donationCategoriesProvider =
    FutureProvider.autoDispose<List<CategoryEntity>>((ref) {
  return ref.watch(donationRepositoryProvider).getCategories();
});

final savedAddressesProvider =
    FutureProvider.autoDispose<List<SavedAddressEntity>>((ref) {
  return ref.watch(getAddressesUseCaseProvider).call();
});

final eligibleNgosProvider = FutureProvider.autoDispose<List<NgoEntity>>((ref) async {
  final result = await ref.watch(getNgosUseCaseProvider).call(verifiedOnly: true);
  return result.ngos.where((ngo) => ngo.isVerified).toList();
});

final donationFlowProvider =
    NotifierProvider<DonationFlowNotifier, DonationDraftState>(
  DonationFlowNotifier.new,
);

class DonationFlowNotifier extends Notifier<DonationDraftState> {
  @override
  DonationDraftState build() => DonationDraftState(
        idempotencyKey: _newIdempotencyKey(),
      );

  static String _newIdempotencyKey() =>
      'arpiva-${DateTime.now().microsecondsSinceEpoch}';

  void selectCategory(CategoryEntity category) {
    state = state.copyWith(selectedCategory: category, clearError: true);
  }

  void addItem(DonationDraftItem item) {
    state = state.copyWith(
      items: [...state.items, item],
      clearError: true,
    );
  }

  void updateItem(DonationDraftItem updated) {
    state = state.copyWith(
      items: state.items
          .map((item) => item.localId == updated.localId ? updated : item)
          .toList(),
      clearError: true,
    );
  }

  void removeItem(String localId) {
    state = state.copyWith(
      items: state.items.where((item) => item.localId != localId).toList(),
      clearError: true,
    );
  }

  Future<bool> uploadPhoto(
    String filePath, {
    Uint8List? bytes,
    String? filename,
    String? replaceId,
  }) async {
    state = state.copyWith(
      isUploading: true,
      uploadProgress: 0,
      clearError: true,
    );

    try {
      final uploaded = await ref.read(uploadEvidenceImageUseCaseProvider).call(
            filePath: filePath,
            bytes: bytes,
            filename: filename,
            onProgress: (progress) {
              state = state.copyWith(uploadProgress: progress);
            },
          );

      final updatedList = replaceId != null
          ? state.uploadedPhotos
              .map((photo) => photo.id == replaceId ? uploaded : photo)
              .toList()
          : [...state.uploadedPhotos, uploaded];

      state = state.copyWith(
        uploadedPhotos: updatedList,
        isUploading: false,
        clearUploadProgress: true,
      );
      return true;
    } on Failure catch (failure) {
      state = state.copyWith(
        isUploading: false,
        clearUploadProgress: true,
        errorMessage: failure.message,
      );
      return false;
    } catch (e) {
      state = state.copyWith(
        isUploading: false,
        clearUploadProgress: true,
        errorMessage: e.toString(),
      );
      return false;
    }
  }

  void removePhoto(String id) {
    state = state.copyWith(
      uploadedPhotos: state.uploadedPhotos.where((p) => p.id != id).toList(),
      clearError: true,
    );
  }

  void selectAddress(SavedAddressEntity address) {
    state = state.copyWith(selectedAddress: address, clearError: true);
  }

  Future<SavedAddressEntity?> addNewAddress({
    required String addressLine,
    String? landmark,
    required String city,
    required String stateName,
    required String pincode,
    String? contactNumber,
    bool isDefault = true,
  }) async {
    state = state.copyWith(isSubmitting: true, clearError: true);
    try {
      final created = await ref.read(createAddressUseCaseProvider).call(
            addressLine: addressLine,
            landmark: landmark,
            city: city,
            state: stateName,
            pincode: pincode,
            contactNumber: contactNumber,
            isDefault: isDefault,
          );
      state = state.copyWith(
        selectedAddress: created,
        isSubmitting: false,
      );
      ref.invalidate(savedAddressesProvider);
      return created;
    } on Failure catch (failure) {
      state = state.copyWith(isSubmitting: false, errorMessage: failure.message);
      return null;
    } catch (e) {
      state = state.copyWith(isSubmitting: false, errorMessage: e.toString());
      return null;
    }
  }

  void selectNgo(NgoEntity ngo) {
    if (!ngo.isVerified) {
      state = state.copyWith(
        errorMessage: 'Only verified and active NGOs can be selected.',
      );
      return;
    }
    state = state.copyWith(selectedNgo: ngo, clearError: true);
  }

  void setPickupSchedule({
    required DateTime pickupDate,
    required String pickupTimeSlot,
    String? description,
  }) {
    state = state.copyWith(
      pickupDate: pickupDate,
      pickupTimeSlot: pickupTimeSlot,
      description: description,
      clearError: true,
    );
  }

  Future<CreatedDonationEntity?> submitDonation() async {
    if (state.isSubmitting) return null;

    if (state.items.isEmpty ||
        state.selectedAddress == null ||
        state.selectedNgo == null ||
        state.pickupDate == null ||
        state.pickupTimeSlot == null) {
      state = state.copyWith(
        errorMessage: 'Please complete all required donation steps before submitting.',
      );
      return null;
    }

    state = state.copyWith(isSubmitting: true, clearError: true);
    try {
      final created = await ref.read(createDonationUseCaseProvider).call(state);
      state = state.copyWith(
        isSubmitting: false,
        submittedDonation: created,
      );
      return created;
    } on Failure catch (failure) {
      state = state.copyWith(
        isSubmitting: false,
        errorMessage: failure.message,
      );
      return null;
    } catch (e) {
      state = state.copyWith(
        isSubmitting: false,
        errorMessage: e.toString(),
      );
      return null;
    }
  }

  void resetDraft() {
    state = DonationDraftState(
      idempotencyKey: _newIdempotencyKey(),
    );
  }

  void clearError() {
    if (state.errorMessage != null) {
      state = state.copyWith(clearError: true);
    }
  }
}
