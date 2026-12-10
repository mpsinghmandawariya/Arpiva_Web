import 'dart:typed_data';

import '../entities/picker_entities.dart';

abstract class PickerRepository {
  Future<PickerProfileEntity?> getMyProfile();

  Future<PickerProfileEntity> registerPicker({
    required String fullName,
    required String mobile,
    required String addressLine,
    required String city,
    required String pincode,
  });

  Future<PickerProfileEntity> updateMyProfile({
    String? fullName,
    String? mobile,
    String? addressLine,
    String? city,
    String? pincode,
  });

  Future<PickerProfileEntity> updateAvailability(bool isAvailable);

  Future<PickerDocumentEntity> uploadDocument({
    required String documentType,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  });

  Future<List<AvailablePickupDonationEntity>> getAvailableDonations();

  Future<PickerAssignmentEntity> pickDonation(
    String donationId, {
    String? notes,
  });

  Future<List<PickerAssignmentEntity>> getMyAssignments({String? status});

  Future<PickerAssignmentEntity> getAssignmentDetails(String assignmentId);

  Future<PickerAssignmentEntity> confirmAssignment(String assignmentId);

  Future<PickerAssignmentEntity> arrivePickup(String assignmentId);

  Future<AssignmentEvidenceEntity> uploadPickupProof({
    required String assignmentId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  });

  Future<PickerAssignmentEntity> confirmPickup(
    String assignmentId, {
    String? notes,
  });

  Future<PickerAssignmentEntity> startTransit(
    String assignmentId, {
    String? notes,
  });

  Future<PickerAssignmentEntity> arriveDelivery(String assignmentId);

  Future<AssignmentEvidenceEntity> uploadDeliveryProof({
    required String assignmentId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  });

  Future<PickerAssignmentEntity> confirmDelivery(
    String assignmentId, {
    String? notes,
  });

  Future<PickerAssignmentEntity> failPickup(
    String assignmentId, {
    required String reason,
  });
}
