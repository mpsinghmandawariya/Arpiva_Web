import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../../core/network/api_exceptions.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../../domain/repositories/ngo_management_repository.dart';
import '../datasources/ngo_management_remote_datasource.dart';

class NgoManagementRepositoryImpl implements NgoManagementRepository {
  const NgoManagementRepositoryImpl(this._remoteDataSource);

  final NgoManagementRemoteDataSource _remoteDataSource;

  @override
  Future<NgoDashboardStatsEntity> getDashboardStats() async {
    try {
      return await _remoteDataSource.getDashboardStats();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<MyNgoProfileEntity?> getMyNgo() async {
    try {
      return await _remoteDataSource.getMyNgo();
    } on ApiException catch (e) {
      if (e.statusCode == 404) {
        return null;
      }
      throw e.toFailure();
    }
  }

  @override
  Future<MyNgoProfileEntity> registerNgo({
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
    try {
      return await _remoteDataSource.registerNgo(
        organizationName: organizationName,
        description: description,
        location: location,
        acceptedCategories: acceptedCategories,
        registrationNumber: registrationNumber,
        organizationType: organizationType,
        establishedDate: establishedDate,
        addressText: addressText,
        city: city,
        state: state,
        pincode: pincode,
        website: website,
        contactPerson: contactPerson,
        contactEmail: contactEmail,
        contactPhone: contactPhone,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<MyNgoProfileEntity> updateMyNgo({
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
    try {
      return await _remoteDataSource.updateMyNgo(
        organizationName: organizationName,
        description: description,
        location: location,
        acceptedCategories: acceptedCategories,
        organizationType: organizationType,
        establishedDate: establishedDate,
        addressText: addressText,
        city: city,
        state: state,
        pincode: pincode,
        website: website,
        contactPerson: contactPerson,
        contactEmail: contactEmail,
        contactPhone: contactPhone,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoDocumentEntity> uploadLogo({
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    try {
      return await _remoteDataSource.uploadLogo(
        filePath: filePath,
        bytes: bytes,
        filename: filename,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e).toFailure();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoDocumentEntity> uploadDocument({
    required String documentType,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    try {
      return await _remoteDataSource.uploadDocument(
        documentType: documentType,
        filePath: filePath,
        bytes: bytes,
        filename: filename,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e).toFailure();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<List<NgoRequirementGroupEntity>> getMyRequirements() async {
    try {
      return await _remoteDataSource.getMyRequirements();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoRequirementGroupEntity> createRequirement({
    required String title,
    String? description,
    required String categoryId,
    required String itemName,
    required int requiredQuantity,
    required String unit,
  }) async {
    try {
      return await _remoteDataSource.createRequirement(
        title: title,
        description: description,
        categoryId: categoryId,
        itemName: itemName,
        requiredQuantity: requiredQuantity,
        unit: unit,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<void> closeRequirement(String requirementId) async {
    try {
      await _remoteDataSource.closeRequirement(requirementId);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<List<NgoIncomingDonationEntity>> getIncomingDonations({
    String? status,
  }) async {
    try {
      return await _remoteDataSource.getIncomingDonations(status: status);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoIncomingDonationEntity> acceptDonation(
    String donationId, {
    String? remarks,
  }) async {
    try {
      return await _remoteDataSource.acceptDonation(
        donationId,
        remarks: remarks,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoIncomingDonationEntity> rejectDonation(
    String donationId, {
    required String reason,
  }) async {
    try {
      return await _remoteDataSource.rejectDonation(
        donationId,
        reason: reason,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoIncomingDonationEntity> confirmReceipt(
    String donationId, {
    String? remarks,
  }) async {
    try {
      return await _remoteDataSource.confirmReceipt(
        donationId,
        remarks: remarks,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<List<NgoPickerEntity>> getPickers() async {
    try {
      return await _remoteDataSource.getPickers();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoPickerEntity> addPicker({
    required String fullName,
    required String email,
    required String mobile,
    required String password,
    required String addressLine,
    required String city,
    required String pincode,
  }) async {
    try {
      return await _remoteDataSource.addPicker(
        fullName: fullName,
        email: email,
        mobile: mobile,
        password: password,
        addressLine: addressLine,
        city: city,
        pincode: pincode,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoIncomingDonationEntity> assignPicker(
    String donationId, {
    required String pickerId,
    String? notes,
  }) async {
    try {
      return await _remoteDataSource.assignPicker(
        donationId,
        pickerId: pickerId,
        notes: notes,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoIncomingDonationEntity> getDonationDetails(String donationId) async {
    try {
      return await _remoteDataSource.getDonationDetails(donationId);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<List<NgoDistributionDonationEntity>> getDistributions() async {
    try {
      return await _remoteDataSource.getDistributions();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoEvidenceFileEntity> uploadDistributionProof({
    required String donationId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    try {
      return await _remoteDataSource.uploadDistributionProof(
        donationId: donationId,
        filePath: filePath,
        bytes: bytes,
        filename: filename,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e).toFailure();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoDistributionRecordEntity> recordDistribution({
    required String donationId,
    required String donationItemId,
    required int distributedQuantity,
    int? beneficiaryCount,
    String? beneficiarySummary,
    required DateTime distributionDate,
    String? remarks,
    bool markComplete = false,
  }) async {
    try {
      return await _remoteDataSource.recordDistribution(
        donationId: donationId,
        donationItemId: donationItemId,
        distributedQuantity: distributedQuantity,
        beneficiaryCount: beneficiaryCount,
        beneficiarySummary: beneficiarySummary,
        distributionDate: distributionDate,
        remarks: remarks,
        markComplete: markComplete,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoIncomingDonationEntity> completeDonation(
    String donationId, {
    String? remarks,
  }) async {
    try {
      return await _remoteDataSource.completeDonation(
        donationId,
        remarks: remarks,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<NgoReportsEntity> getReports() async {
    try {
      return await _remoteDataSource.getReports();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }
}
