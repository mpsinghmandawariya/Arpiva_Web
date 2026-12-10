import '../../../core/network/api_endpoints.dart';
import '../../../core/network/api_exceptions.dart';
import '../../../core/network/dio_client.dart';
import '../../ngo/data/models/ngo_management_models.dart';
import '../../ngo/domain/entities/ngo_management_entities.dart';
import '../../picker/data/models/picker_models.dart';
import '../../picker/domain/entities/picker_entities.dart';

class AdminUnassignedDonationEntity {
  const AdminUnassignedDonationEntity({
    required this.id,
    required this.donationCode,
    required this.donorName,
    required this.ngoName,
    required this.pickupAddress,
    required this.pickupTimeSlot,
  });

  final String id;
  final String donationCode;
  final String donorName;
  final String ngoName;
  final String pickupAddress;
  final String pickupTimeSlot;

  factory AdminUnassignedDonationEntity.fromJson(Map<String, dynamic> json) {
    final donor = json['donor'] as Map<String, dynamic>? ?? const {};
    final ngo = json['ngo'] as Map<String, dynamic>? ?? const {};
    final addr = json['address'] as Map<String, dynamic>?;
    final addrText = addr == null
        ? 'Donor address'
        : [addr['addressLine'], addr['city'], addr['pincode']]
            .where((e) => e != null && e.toString().trim().isNotEmpty)
            .join(', ');
    return AdminUnassignedDonationEntity(
      id: (json['id'] ?? '').toString(),
      donationCode: (json['donationCode'] ?? '').toString(),
      donorName: (donor['fullName'] ?? 'Donor').toString(),
      ngoName: (ngo['organizationName'] ?? 'NGO').toString(),
      pickupAddress: addrText,
      pickupTimeSlot: (json['pickupTimeSlot'] ?? '').toString(),
    );
  }
}

class AdminRemoteDataSource {
  const AdminRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<List<MyNgoProfileEntity>> getNgos({String? status}) async {
    try {
      final response = await _dioClient.get<dynamic>(
        ApiEndpoints.adminNgos,
        queryParameters: {
          if (status != null && status != 'ALL') 'status': status,
        },
      );
      final list = response.data is List
          ? response.data as List<dynamic>
          : const <dynamic>[];
      return list
          .whereType<Map<String, dynamic>>()
          .map(MyNgoProfileModel.fromJson)
          .toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<MyNgoProfileEntity> verifyNgo({
    required String ngoId,
    required NgoVerificationStatus status,
    String? reason,
  }) async {
    try {
      final response = await _dioClient.post<Map<String, dynamic>>(
        ApiEndpoints.adminVerifyNgo(ngoId),
        data: {
          'status': status.apiValue,
          if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
        },
      );
      return MyNgoProfileModel.fromJson(response.data ?? const {});
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<PickerProfileEntity>> getPickers({
    String? status,
    bool availableOnly = false,
  }) async {
    try {
      final response = await _dioClient.get<dynamic>(
        ApiEndpoints.adminPickers,
        queryParameters: {
          if (status != null && status != 'ALL') 'status': status,
          if (availableOnly) 'available': 'true',
        },
      );
      final list = response.data is List
          ? response.data as List<dynamic>
          : const <dynamic>[];
      return list
          .whereType<Map<String, dynamic>>()
          .map(PickerProfileModel.fromJson)
          .toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<PickerProfileEntity> verifyPicker({
    required String pickerId,
    required NgoVerificationStatus status,
    String? reason,
  }) async {
    try {
      final response = await _dioClient.post<Map<String, dynamic>>(
        ApiEndpoints.adminVerifyPicker(pickerId),
        data: {
          'status': status.apiValue,
          if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
        },
      );
      return PickerProfileModel.fromJson(response.data ?? const {});
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<AdminUnassignedDonationEntity>> getUnassignedDonations() async {
    try {
      final response =
          await _dioClient.get<dynamic>(ApiEndpoints.adminUnassignedDonations);
      final list = response.data is List
          ? response.data as List<dynamic>
          : const <dynamic>[];
      return list
          .whereType<Map<String, dynamic>>()
          .map(AdminUnassignedDonationEntity.fromJson)
          .toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<PickerAssignmentEntity>> getAssignments({String? status}) async {
    try {
      final response = await _dioClient.get<dynamic>(
        ApiEndpoints.adminAssignments,
        queryParameters: {
          if (status != null && status != 'ALL') 'status': status,
        },
      );
      final list = response.data is List
          ? response.data as List<dynamic>
          : const <dynamic>[];
      return list
          .whereType<Map<String, dynamic>>()
          .map(PickerAssignmentModel.fromJson)
          .toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> assignPicker({
    required String donationId,
    required String pickerId,
    String? notes,
  }) async {
    try {
      await _dioClient.post<Map<String, dynamic>>(
        ApiEndpoints.adminAssignPicker(donationId),
        data: {
          'pickerId': pickerId,
          if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        },
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> reassignPicker({
    required String assignmentId,
    required String pickerId,
    required String reason,
  }) async {
    try {
      await _dioClient.post<Map<String, dynamic>>(
        ApiEndpoints.adminReassignPicker(assignmentId),
        data: {'pickerId': pickerId, 'reason': reason.trim()},
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> cancelAssignment({
    required String assignmentId,
    required String reason,
  }) async {
    try {
      await _dioClient.post<Map<String, dynamic>>(
        ApiEndpoints.adminCancelAssignment(assignmentId),
        data: {'reason': reason.trim()},
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }
}
