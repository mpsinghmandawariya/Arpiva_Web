import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../models/ngo_model.dart';

class NgoRemoteDataSource {
  const NgoRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<List<NgoModel>> getNgos({
    String? query,
    String? category,
    bool verifiedOnly = false,
  }) async {
    final response = await _dioClient.get<dynamic>(
      ApiEndpoints.ngos,
      queryParameters: {
        if (query != null && query.trim().isNotEmpty) 'search': query.trim(),
        if (category != null && category != 'All') 'category': category,
        if (verifiedOnly) 'verified': true,
      },
    );

    final raw = response.data;
    final List<dynamic> list = raw is List
        ? raw
        : (raw is Map<String, dynamic> && raw['items'] is List)
            ? raw['items'] as List<dynamic>
            : const [];

    return list
        .whereType<Map<String, dynamic>>()
        .map(NgoModel.fromJson)
        .toList();
  }

  Future<NgoModel> getNgoDetails(String id) async {
    final response = await _dioClient.get<Map<String, dynamic>>(
      ApiEndpoints.ngoDetails(id),
    );
    return NgoModel.fromJson(response.data ?? const {});
  }

  Future<List<NgoRequirementModel>> getNgoRequirements(String id) async {
    final response = await _dioClient.get<dynamic>(
      ApiEndpoints.ngoRequirementsById(id),
    );
    final raw = response.data;
    final List<dynamic> list = raw is List
        ? raw
        : (raw is Map<String, dynamic> && raw['items'] is List)
            ? raw['items'] as List<dynamic>
            : const [];

    return list
        .whereType<Map<String, dynamic>>()
        .map(NgoRequirementModel.fromJson)
        .toList();
  }
}
