import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../explore/data/models/explore_models.dart';
import '../../domain/entities/donation_draft.dart';
import '../models/donation_models.dart';

class DonationRemoteDataSource {
  const DonationRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<List<CategoryModel>> getCategories() async {
    final response = await _dioClient.get<dynamic>(ApiEndpoints.categories);
    final raw = response.data;
    final list = raw is List ? raw : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(CategoryModel.fromJson)
        .toList();
  }

  Future<List<SavedAddressModel>> getAddresses() async {
    final response = await _dioClient.get<dynamic>(ApiEndpoints.addresses);
    final raw = response.data;
    final list = raw is List ? raw : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(SavedAddressModel.fromJson)
        .toList();
  }

  Future<SavedAddressModel> createAddress({
    required String addressLine,
    String? landmark,
    required String city,
    required String state,
    required String pincode,
    String? contactNumber,
    bool isDefault = false,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.addresses,
      data: {
        'addressLine': addressLine.trim(),
        if (landmark != null && landmark.trim().isNotEmpty)
          'landmark': landmark.trim(),
        'city': city.trim(),
        'state': state.trim(),
        'pincode': pincode.trim(),
        if (contactNumber != null && contactNumber.trim().isNotEmpty)
          'contactNumber': contactNumber.trim(),
        'isDefault': isDefault,
      },
    );
    return SavedAddressModel.fromJson(response.data ?? const {});
  }

  Future<UploadedEvidenceModel> uploadItemPhoto({
    required String filePath,
    Uint8List? bytes,
    String? filename,
    void Function(double progress)? onProgress,
  }) async {
    final formData = FormData.fromMap({
      'file': bytes != null
          ? MultipartFile.fromBytes(
              bytes,
              filename: filename ?? 'item_photo.jpg',
            )
          : await MultipartFile.fromFile(filePath),
    });

    final response = await _dioClient.raw.post<Map<String, dynamic>>(
      ApiEndpoints.uploads,
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
      onSendProgress: (sent, total) {
        if (total > 0 && onProgress != null) {
          onProgress((sent / total).clamp(0.0, 1.0));
        }
      },
    );

    return UploadedEvidenceModel.fromJson(
      response.data ?? const {},
      localPath: filePath,
    );
  }

  Future<CreatedDonationModel> createDonation(DonationDraftState draft) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.donations,
      options: Options(
        headers: {
          if (draft.idempotencyKey != null)
            'Idempotency-Key': draft.idempotencyKey,
        },
      ),
      data: {
        'ngoId': draft.selectedNgo!.id,
        'addressId': draft.selectedAddress!.id,
        if (draft.description != null && draft.description!.trim().isNotEmpty)
          'description': draft.description!.trim(),
        'pickupDate': draft.pickupDate!.toUtc().toIso8601String(),
        'pickupTimeSlot': draft.pickupTimeSlot!,
        if (draft.idempotencyKey != null)
          'idempotencyKey': draft.idempotencyKey,
        'items': draft.items
            .map(
              (item) => {
                'categoryId': item.categoryId,
                'itemName': item.itemName.trim(),
                if (item.description != null &&
                    item.description!.trim().isNotEmpty)
                  'description': item.description!.trim(),
                'quantity': item.quantity,
                'unit': item.unit.trim(),
                'condition': item.condition.apiValue,
              },
            )
            .toList(),
        'evidenceFileIds': draft.uploadedPhotos.map((p) => p.id).toList(),
      },
    );

    return CreatedDonationModel.fromJson(response.data ?? const {});
  }

  Future<void> cancelDonation(String id) async {
    await _dioClient.raw.delete<Map<String, dynamic>>(
      ApiEndpoints.donationDetails(id),
    );
  }
}
