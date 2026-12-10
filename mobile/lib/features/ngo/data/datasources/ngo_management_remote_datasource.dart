import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../models/ngo_management_models.dart';

class NgoManagementRemoteDataSource {
  const NgoManagementRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<NgoDashboardStatsModel> getDashboardStats() async {
    final response =
        await _dioClient.get<Map<String, dynamic>>(ApiEndpoints.ngoDashboard);
    return NgoDashboardStatsModel.fromJson(response.data ?? const {});
  }

  Future<MyNgoProfileModel> getMyNgo() async {
    final response =
        await _dioClient.get<Map<String, dynamic>>(ApiEndpoints.ngoMe);
    return MyNgoProfileModel.fromJson(response.data ?? const {});
  }

  Future<MyNgoProfileModel> registerNgo({
    required String organizationName,
    required String description,
    required String location,
    required List<String> acceptedCategories,
    String? registrationNumber,
    String? organizationType,
    DateTime? establishedDate,
    String? addressText,
    String? city,
    String? state,
    String? pincode,
    String? website,
    String? contactPerson,
    String? contactEmail,
    String? contactPhone,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.ngoRegister,
      data: {
        'organizationName': organizationName.trim(),
        'description': description.trim(),
        'location': location.trim(),
        'acceptedCategories': acceptedCategories,
        if (registrationNumber != null && registrationNumber.trim().isNotEmpty)
          'registrationNumber': registrationNumber.trim(),
        if (organizationType != null && organizationType.trim().isNotEmpty)
          'organizationType': organizationType.trim(),
        if (establishedDate != null)
          'establishedDate': establishedDate.toIso8601String(),
        if (addressText != null && addressText.trim().isNotEmpty)
          'addressText': addressText.trim(),
        if (city != null && city.trim().isNotEmpty) 'city': city.trim(),
        if (state != null && state.trim().isNotEmpty) 'state': state.trim(),
        if (pincode != null && pincode.trim().isNotEmpty)
          'pincode': pincode.trim(),
        if (website != null && website.trim().isNotEmpty)
          'website': website.trim(),
        if (contactPerson != null && contactPerson.trim().isNotEmpty)
          'contactPerson': contactPerson.trim(),
        if (contactEmail != null && contactEmail.trim().isNotEmpty)
          'contactEmail': contactEmail.trim(),
        if (contactPhone != null && contactPhone.trim().isNotEmpty)
          'contactPhone': contactPhone.trim(),
      },
    );
    return MyNgoProfileModel.fromJson(response.data ?? const {});
  }

  Future<MyNgoProfileModel> updateMyNgo({
    String? organizationName,
    String? description,
    String? location,
    List<String>? acceptedCategories,
    String? organizationType,
    DateTime? establishedDate,
    String? addressText,
    String? city,
    String? state,
    String? pincode,
    String? website,
    String? contactPerson,
    String? contactEmail,
    String? contactPhone,
  }) async {
    final response = await _dioClient.patch<Map<String, dynamic>>(
      ApiEndpoints.ngoMe,
      data: {
        if (organizationName != null) 'organizationName': organizationName.trim(),
        if (description != null) 'description': description.trim(),
        if (location != null) 'location': location.trim(),
        if (acceptedCategories != null) 'acceptedCategories': acceptedCategories,
        if (organizationType != null) 'organizationType': organizationType.trim(),
        if (establishedDate != null)
          'establishedDate': establishedDate.toIso8601String(),
        if (addressText != null) 'addressText': addressText.trim(),
        if (city != null) 'city': city.trim(),
        if (state != null) 'state': state.trim(),
        if (pincode != null) 'pincode': pincode.trim(),
        if (website != null) 'website': website.trim(),
        if (contactPerson != null) 'contactPerson': contactPerson.trim(),
        if (contactEmail != null) 'contactEmail': contactEmail.trim(),
        if (contactPhone != null) 'contactPhone': contactPhone.trim(),
      },
    );
    return MyNgoProfileModel.fromJson(response.data ?? const {});
  }

  Future<NgoDocumentModel> uploadLogo({
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    final formData = FormData.fromMap({
      'file': bytes != null
          ? MultipartFile.fromBytes(
              bytes,
              filename: filename ?? 'ngo_logo.png',
            )
          : await MultipartFile.fromFile(filePath),
    });
    final response = await _dioClient.raw.post<Map<String, dynamic>>(
      ApiEndpoints.ngoLogo,
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    return NgoDocumentModel.fromJson(response.data ?? const {});
  }

  Future<NgoDocumentModel> uploadDocument({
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
              filename: filename ?? 'ngo_document.jpg',
            )
          : await MultipartFile.fromFile(filePath),
    });
    final response = await _dioClient.raw.post<Map<String, dynamic>>(
      ApiEndpoints.ngoDocuments,
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    return NgoDocumentModel.fromJson(response.data ?? const {});
  }

  Future<List<NgoRequirementGroupModel>> getMyRequirements() async {
    final response =
        await _dioClient.get<dynamic>(ApiEndpoints.ngoRequirements);
    final list = response.data is List
        ? response.data as List<dynamic>
        : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(NgoRequirementGroupModel.fromJson)
        .toList();
  }

  Future<NgoRequirementGroupModel> createRequirement({
    required String title,
    String? description,
    required String categoryId,
    required String itemName,
    required int requiredQuantity,
    required String unit,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.ngoRequirements,
      data: {
        'title': title.trim(),
        if (description != null && description.trim().isNotEmpty)
          'description': description.trim(),
        'items': [
          {
            'categoryId': categoryId,
            'itemName': itemName.trim(),
            'requiredQuantity': requiredQuantity,
            'unit': unit.trim(),
          },
        ],
      },
    );
    return NgoRequirementGroupModel.fromJson(response.data ?? const {});
  }

  Future<void> closeRequirement(String requirementId) async {
    await _dioClient.patch<Map<String, dynamic>>(
      ApiEndpoints.ngoRequirementById(requirementId),
      data: {'status': 'CLOSED'},
    );
  }

  Future<List<NgoIncomingDonationModel>> getIncomingDonations({
    String? status,
  }) async {
    final response = await _dioClient.get<dynamic>(
      ApiEndpoints.ngoIncomingDonations,
      queryParameters: {
        if (status != null && status.isNotEmpty) 'status': status,
      },
    );
    final list = response.data is List
        ? response.data as List<dynamic>
        : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(NgoIncomingDonationModel.fromJson)
        .toList();
  }

  Future<NgoIncomingDonationModel> acceptDonation(
    String donationId, {
    String? remarks,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.acceptNgoDonation(donationId),
      data: {
        if (remarks != null && remarks.trim().isNotEmpty)
          'remarks': remarks.trim(),
      },
    );
    return NgoIncomingDonationModel.fromJson(response.data ?? const {});
  }

  Future<NgoIncomingDonationModel> rejectDonation(
    String donationId, {
    required String reason,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.rejectNgoDonation(donationId),
      data: {'reason': reason.trim()},
    );
    return NgoIncomingDonationModel.fromJson(response.data ?? const {});
  }

  Future<NgoIncomingDonationModel> confirmReceipt(
    String donationId, {
    String? remarks,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.confirmNgoReceipt(donationId),
      data: {
        if (remarks != null && remarks.trim().isNotEmpty)
          'remarks': remarks.trim(),
      },
    );
    return NgoIncomingDonationModel.fromJson(response.data ?? const {});
  }

  Future<List<NgoPickerModel>> getPickers() async {
    final response = await _dioClient.get<dynamic>(ApiEndpoints.ngoPickers);
    final list = response.data is List
        ? response.data as List<dynamic>
        : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(NgoPickerModel.fromJson)
        .toList();
  }

  Future<NgoPickerModel> addPicker({
    required String fullName,
    required String email,
    required String mobile,
    required String password,
    required String addressLine,
    required String city,
    required String pincode,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.ngoPickers,
      data: {
        'fullName': fullName.trim(),
        'email': email.trim(),
        'mobile': mobile.trim(),
        'password': password,
        'addressLine': addressLine.trim(),
        'city': city.trim(),
        'pincode': pincode.trim(),
      },
    );
    return NgoPickerModel.fromJson(response.data ?? const {});
  }

  Future<NgoIncomingDonationModel> assignPicker(
    String donationId, {
    required String pickerId,
    String? notes,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.assignNgoDonationPicker(donationId),
      data: {
        'pickerId': pickerId,
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    );
    return NgoIncomingDonationModel.fromJson(response.data ?? const {});
  }

  Future<NgoIncomingDonationModel> getDonationDetails(String donationId) async {
    final response = await _dioClient.get<Map<String, dynamic>>(
      ApiEndpoints.ngoDonationDetails(donationId),
    );
    return NgoIncomingDonationModel.fromJson(response.data ?? const {});
  }

  Future<List<NgoDistributionDonationModel>> getDistributions() async {
    final response =
        await _dioClient.get<dynamic>(ApiEndpoints.ngoDistributions);
    final list = response.data is List
        ? response.data as List<dynamic>
        : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(NgoDistributionDonationModel.fromJson)
        .toList();
  }

  Future<NgoEvidenceFileModel> uploadDistributionProof({
    required String donationId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    final formData = FormData.fromMap({
      'file': bytes != null
          ? MultipartFile.fromBytes(
              bytes,
              filename: filename ?? 'distribution_proof.jpg',
            )
          : await MultipartFile.fromFile(filePath),
    });
    final response = await _dioClient.raw.post<Map<String, dynamic>>(
      ApiEndpoints.ngoDistributionProof(donationId),
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    return NgoEvidenceFileModel.fromJson(response.data ?? const {});
  }

  Future<NgoDistributionRecordModel> recordDistribution({
    required String donationId,
    required String donationItemId,
    required int distributedQuantity,
    int? beneficiaryCount,
    String? beneficiarySummary,
    required DateTime distributionDate,
    String? remarks,
    bool markComplete = false,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.ngoRecordDistribution(donationId),
      data: {
        'donationItemId': donationItemId,
        'distributedQuantity': distributedQuantity,
        if (beneficiaryCount != null) 'beneficiaryCount': beneficiaryCount,
        if (beneficiarySummary != null && beneficiarySummary.trim().isNotEmpty)
          'beneficiarySummary': beneficiarySummary.trim(),
        'distributionDate': distributionDate.toIso8601String(),
        if (remarks != null && remarks.trim().isNotEmpty)
          'remarks': remarks.trim(),
        'markComplete': markComplete,
      },
    );
    return NgoDistributionRecordModel.fromJson(response.data ?? const {});
  }

  Future<NgoIncomingDonationModel> completeDonation(
    String donationId, {
    String? remarks,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.ngoCompleteDonation(donationId),
      data: {
        if (remarks != null && remarks.trim().isNotEmpty)
          'remarks': remarks.trim(),
      },
    );
    return NgoIncomingDonationModel.fromJson(response.data ?? const {});
  }

  Future<NgoReportsModel> getReports() async {
    final response =
        await _dioClient.get<Map<String, dynamic>>(ApiEndpoints.ngoReports);
    return NgoReportsModel.fromJson(response.data ?? const {});
  }
}
