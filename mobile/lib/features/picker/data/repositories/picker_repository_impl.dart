import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../domain/entities/picker_entities.dart';
import '../../domain/repositories/picker_repository.dart';
import '../datasources/picker_remote_datasource.dart';

class PickerRepositoryImpl implements PickerRepository {
  const PickerRepositoryImpl(this._remoteDataSource);

  final PickerRemoteDataSource _remoteDataSource;

  @override
  Future<PickerProfileEntity?> getMyProfile() async {
    try {
      return await _remoteDataSource.getMyProfile();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<PickerProfileEntity> registerPicker({
    required String fullName,
    required String mobile,
    required String addressLine,
    required String city,
    required String pincode,
  }) async {
    try {
      return await _remoteDataSource.registerPicker(
        fullName: fullName,
        mobile: mobile,
        addressLine: addressLine,
        city: city,
        pincode: pincode,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<PickerProfileEntity> updateMyProfile({
    String? fullName,
    String? mobile,
    String? addressLine,
    String? city,
    String? pincode,
  }) async {
    try {
      return await _remoteDataSource.updateMyProfile(
        fullName: fullName,
        mobile: mobile,
        addressLine: addressLine,
        city: city,
        pincode: pincode,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<PickerProfileEntity> updateAvailability(bool isAvailable) async {
    try {
      return await _remoteDataSource.updateAvailability(isAvailable);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<PickerDocumentEntity> uploadDocument({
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
  Future<List<AvailablePickupDonationEntity>> getAvailableDonations() async {
    try {
      return await _remoteDataSource.getAvailableDonations();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<PickerAssignmentEntity> pickDonation(
    String donationId, {
    String? notes,
  }) async {
    try {
      return await _remoteDataSource.pickDonation(donationId, notes: notes);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<List<PickerAssignmentEntity>> getMyAssignments({String? status}) async {
    try {
      return await _remoteDataSource.getMyAssignments(status: status);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<PickerAssignmentEntity> getAssignmentDetails(String assignmentId) async {
    try {
      return await _remoteDataSource.getAssignmentDetails(assignmentId);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<PickerAssignmentEntity> confirmAssignment(String assignmentId) =>
      _postAction(ApiEndpoints.pickerConfirmAssignment(assignmentId));

  @override
  Future<PickerAssignmentEntity> arrivePickup(String assignmentId) =>
      _postAction(ApiEndpoints.pickerArrivePickup(assignmentId));

  @override
  Future<AssignmentEvidenceEntity> uploadPickupProof({
    required String assignmentId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    try {
      return await _remoteDataSource.uploadProof(
        ApiEndpoints.pickerUploadPickupProof(assignmentId),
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
  Future<PickerAssignmentEntity> confirmPickup(
    String assignmentId, {
    String? notes,
  }) =>
      _postAction(
        ApiEndpoints.pickerConfirmPickup(assignmentId),
        data: {
          if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        },
      );

  @override
  Future<PickerAssignmentEntity> startTransit(
    String assignmentId, {
    String? notes,
  }) =>
      _postAction(
        ApiEndpoints.pickerStartTransit(assignmentId),
        data: {
          if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        },
      );

  @override
  Future<PickerAssignmentEntity> arriveDelivery(String assignmentId) =>
      _postAction(ApiEndpoints.pickerArriveDelivery(assignmentId));

  @override
  Future<AssignmentEvidenceEntity> uploadDeliveryProof({
    required String assignmentId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async {
    try {
      return await _remoteDataSource.uploadProof(
        ApiEndpoints.pickerUploadDeliveryProof(assignmentId),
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
  Future<PickerAssignmentEntity> confirmDelivery(
    String assignmentId, {
    String? notes,
  }) =>
      _postAction(
        ApiEndpoints.pickerConfirmDelivery(assignmentId),
        data: {
          if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        },
      );

  @override
  Future<PickerAssignmentEntity> failPickup(
    String assignmentId, {
    required String reason,
  }) =>
      _postAction(
        ApiEndpoints.pickerFailAssignment(assignmentId),
        data: {'reason': reason.trim()},
      );

  Future<PickerAssignmentEntity> _postAction(
    String path, {
    Map<String, dynamic>? data,
  }) async {
    try {
      return await _remoteDataSource.postAssignmentAction(path, data: data);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }
}
