import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../models/donation_record_model.dart';

class HistoryRemoteDataSource {
  const HistoryRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<List<DonationRecordModel>> getDonations() async {
    final response = await _dioClient.get<dynamic>(ApiEndpoints.donations);
    final raw = response.data;
    final List<dynamic> list = raw is List
        ? raw
        : (raw is Map<String, dynamic> && raw['items'] is List)
            ? raw['items'] as List<dynamic>
            : const [];

    return list
        .whereType<Map<String, dynamic>>()
        .map(DonationRecordModel.fromJson)
        .toList();
  }

  Future<DonationRecordModel> getDonationDetails(String id) async {
    final response = await _dioClient.get<Map<String, dynamic>>(
      ApiEndpoints.donationDetails(id),
    );
    return DonationRecordModel.fromJson(response.data ?? const {});
  }

  Future<DonationTrackingModel> getDonationTracking(String id) async {
    final response = await _dioClient.get<Map<String, dynamic>>(
      ApiEndpoints.donationTracking(id),
    );
    return DonationTrackingModel.fromJson(response.data ?? const {});
  }

  Future<DonationRecordModel> verifyAssignedPicker(
    String id, {
    String? notes,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.verifyDonationPicker(id),
      data: {
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    );
    return DonationRecordModel.fromJson(response.data ?? const {});
  }
}
