import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../models/explore_models.dart';

class ExploreRemoteDataSource {
  const ExploreRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<List<CategoryModel>> getCategories() async {
    final response = await _dioClient.get<dynamic>(ApiEndpoints.categories);
    final raw = response.data;
    final List<dynamic> list = raw is List
        ? raw
        : (raw is Map<String, dynamic> && raw['items'] is List)
            ? raw['items'] as List<dynamic>
            : const [];

    return list
        .whereType<Map<String, dynamic>>()
        .map(CategoryModel.fromJson)
        .toList();
  }
}
