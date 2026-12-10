import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../domain/entities/picker_entities.dart';
import '../models/picker_models.dart';

class PickerRemoteDataSource {
  const PickerRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<PickerProfileModel?> getMyProfile() async {
    final response = await _dioClient.get<dynamic>(ApiEndpoints.pickerMe);
    if (response.data == null) return null;
    if (response.data is Map<String, dynamic>) {
      return PickerProfileModel.fromJson(response.data as Map<String, dynamic>);
    }
    return null;
  }

  Future<PickerProfileModel> registerPicker({
    required String fullName,
    required String mobile,
    required String addressLine,
    required String city,
    required String pincode,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.pickerRegister,
      data: {
        'fullName': fullName.trim(),
        'mobile': mobile.trim(),
        'addressLine': addressLine.trim(),
        'city': city.trim(),
        'pincode': pincode.trim(),
      },
    );
    return PickerProfileModel.fromJson(response.data ?? const {});
  }

  Future<PickerProfileModel> updateMyProfile({
    String? fullName,
    String? mobile,
    String? addressLine,
    String? city,
    String? pincode,
  }) async {
    final response = await _dioClient.patch<Map<String, dynamic>>(
      ApiEndpoints.pickerMe,
      data: {
        if (fullName != null) 'fullName': fullName.trim(),
        if (mobile != null) 'mobile': mobile.trim(),
        if (addressLine != null) 'addressLine': addressLine.trim(),
        if (city != null) 'city': city.trim(),
        if (pincode != null) 'pincode': pincode.trim(),
      },
    );
    return PickerProfileModel.fromJson(response.data ?? const {});
  }

  Future<PickerProfileModel> updateAvailability(bool isAvailable) async {
    final response = await _dioClient.patch<Map<String, dynamic>>(
      ApiEndpoints.pickerAvailability,
      data: {'isAvailable': isAvailable},
    );
    return PickerProfileModel.fromJson(response.data ?? const {});
  }

  Future<PickerDocumentModel> uploadDocument({
    required String documentType,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    final formData = FormData.fromMap({
      'documentType': documentType,
      'file': bytes != null
          ? MultipartFile.fromBytes(
              bytes,
              filename: filename ?? 'picker_id.jpg',
            )
          : await MultipartFile.fromFile(filePath),
    });
    final response = await _dioClient.raw.post<Map<String, dynamic>>(
      ApiEndpoints.pickerDocuments,
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    return PickerDocumentModel.fromJson(response.data ?? const {});
  }

  Future<List<AvailablePickupDonationModel>> getAvailableDonations() async {
    final response =
        await _dioClient.get<dynamic>(ApiEndpoints.pickerAvailableDonations);
    final list = response.data is List
        ? response.data as List<dynamic>
        : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(AvailablePickupDonationModel.fromJson)
        .toList();
  }

  Future<PickerAssignmentModel> pickDonation(
    String donationId, {
    String? notes,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.pickerPickDonation(donationId),
      data: {
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    );
    return PickerAssignmentModel.fromJson(response.data ?? const {});
  }

  Future<List<PickerAssignmentModel>> getMyAssignments({String? status}) async {
    final response = await _dioClient.get<dynamic>(
      ApiEndpoints.pickerAssignments,
      queryParameters: {
        if (status != null && status.isNotEmpty) 'status': status,
      },
    );
    final list = response.data is List
        ? response.data as List<dynamic>
        : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(PickerAssignmentModel.fromJson)
        .toList();
  }

  Future<PickerAssignmentModel> getAssignmentDetails(String assignmentId) async {
    final response = await _dioClient.get<Map<String, dynamic>>(
      ApiEndpoints.pickerAssignmentDetails(assignmentId),
    );
    return PickerAssignmentModel.fromJson(response.data ?? const {});
  }

  Future<PickerAssignmentModel> postAssignmentAction(
    String path, {
    Map<String, dynamic>? data,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      path,
      data: data ?? const {},
    );
    return PickerAssignmentModel.fromJson(response.data ?? const {});
  }

  Future<AssignmentEvidenceEntity> uploadProof(
    String path, {
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    final formData = FormData.fromMap({
      'file': bytes != null
          ? MultipartFile.fromBytes(
              bytes,
              filename: filename ?? 'proof.jpg',
            )
          : await MultipartFile.fromFile(filePath),
    });
    final response = await _dioClient.raw.post<Map<String, dynamic>>(
      path,
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    final json = response.data ?? const <String, dynamic>{};
    return AssignmentEvidenceEntity(
      id: (json['id'] ?? '').toString(),
      evidenceType: (json['evidenceType'] ?? 'PICKUP_PROOF').toString(),
      originalFilename: (json['originalFilename'] ?? 'proof.jpg').toString(),
      url: (json['url'] ?? '').toString(),
    );
  }
}
