import 'dart:typed_data';

import '../entities/ngo_management_entities.dart';

abstract class NgoManagementRepository {
  Future<NgoDashboardStatsEntity> getDashboardStats();

  Future<MyNgoProfileEntity?> getMyNgo();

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
  });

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
  });

  Future<NgoDocumentEntity> uploadLogo({
    required String filePath,
    Uint8List? bytes,
    String? filename,
  });

  Future<NgoDocumentEntity> uploadDocument({
    required String documentType,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  });

  Future<List<NgoRequirementGroupEntity>> getMyRequirements();

  Future<NgoRequirementGroupEntity> createRequirement({
    required String title,
    String? description,
    required String categoryId,
    required String itemName,
    required int requiredQuantity,
    required String unit,
  });

  Future<void> closeRequirement(String requirementId);

  Future<List<NgoIncomingDonationEntity>> getIncomingDonations({String? status});

  Future<NgoIncomingDonationEntity> acceptDonation(
    String donationId, {
    String? remarks,
  });

  Future<NgoIncomingDonationEntity> rejectDonation(
    String donationId, {
    required String reason,
  });

  Future<NgoIncomingDonationEntity> confirmReceipt(
    String donationId, {
    String? remarks,
  });

  Future<List<NgoPickerEntity>> getPickers();

  Future<NgoPickerEntity> addPicker({
    required String fullName,
    required String email,
    required String mobile,
    required String password,
    required String addressLine,
    required String city,
    required String pincode,
  });

  Future<NgoIncomingDonationEntity> assignPicker(
    String donationId, {
    required String pickerId,
    String? notes,
  });

  Future<NgoIncomingDonationEntity> getDonationDetails(String donationId);

  Future<List<NgoDistributionDonationEntity>> getDistributions();

  Future<NgoEvidenceFileEntity> uploadDistributionProof({
    required String donationId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  });

  Future<NgoDistributionRecordEntity> recordDistribution({
    required String donationId,
    required String donationItemId,
    required int distributedQuantity,
    int? beneficiaryCount,
    String? beneficiarySummary,
    required DateTime distributionDate,
    String? remarks,
    bool markComplete = false,
  });

  Future<NgoIncomingDonationEntity> completeDonation(
    String donationId, {
    String? remarks,
  });

  Future<NgoReportsEntity> getReports();
}
