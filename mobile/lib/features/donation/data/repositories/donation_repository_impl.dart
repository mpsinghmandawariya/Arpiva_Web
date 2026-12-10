import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../../core/network/api_exceptions.dart';
import '../../../explore/domain/entities/explore_entities.dart';
import '../../domain/entities/donation_draft.dart';
import '../../domain/repositories/donation_repository.dart';
import '../datasources/donation_remote_datasource.dart';

class DonationRepositoryImpl implements DonationRepository {
  const DonationRepositoryImpl(this._remoteDataSource);

  final DonationRemoteDataSource _remoteDataSource;

  @override
  Future<List<CategoryEntity>> getCategories() async {
    try {
      return await _remoteDataSource.getCategories();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<List<SavedAddressEntity>> getAddresses() async {
    try {
      return await _remoteDataSource.getAddresses();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<SavedAddressEntity> createAddress({
    required String addressLine,
    String? landmark,
    required String city,
    required String state,
    required String pincode,
    String? contactNumber,
    bool isDefault = false,
  }) async {
    try {
      return await _remoteDataSource.createAddress(
        addressLine: addressLine,
        landmark: landmark,
        city: city,
        state: state,
        pincode: pincode,
        contactNumber: contactNumber,
        isDefault: isDefault,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<UploadedEvidenceEntity> uploadItemPhoto({
    required String filePath,
    Uint8List? bytes,
    String? filename,
    void Function(double progress)? onProgress,
  }) async {
    try {
      return await _remoteDataSource.uploadItemPhoto(
        filePath: filePath,
        bytes: bytes,
        filename: filename,
        onProgress: onProgress,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e).toFailure();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<CreatedDonationEntity> createDonation(DonationDraftState draft) async {
    try {
      return await _remoteDataSource.createDonation(draft);
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<void> cancelDonation(String id) async {
    try {
      await _remoteDataSource.cancelDonation(id);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e).toFailure();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }
}
