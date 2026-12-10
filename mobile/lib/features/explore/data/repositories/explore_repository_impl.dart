import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../../ngo_discovery/domain/repositories/ngo_discovery_repository.dart';
import '../../domain/entities/explore_entities.dart';
import '../../domain/repositories/explore_repository.dart';
import '../datasources/explore_remote_datasource.dart';
import '../fixtures/explore_dev_fixtures.dart';

class ExploreRepositoryImpl implements ExploreRepository {
  const ExploreRepositoryImpl({
    required ExploreRemoteDataSource remoteDataSource,
    required NgoDiscoveryRepository ngoRepository,
  })  : _remoteDataSource = remoteDataSource,
        _ngoRepository = ngoRepository;

  final ExploreRemoteDataSource _remoteDataSource;
  final NgoDiscoveryRepository _ngoRepository;

  @override
  Future<ExploreFeedResult> getExploreFeed({
    String? query,
    String? category,
    bool useDevelopmentFixtures = false,
  }) async {
    if (useDevelopmentFixtures) {
      final ngoResult = await _ngoRepository.getNgos(
        query: query,
        category: category,
        useDevelopmentFixtures: true,
      );

      final q = query?.trim().toLowerCase() ?? '';
      final filteredOpportunities = ExploreDevFixtures.opportunities.where((item) {
        if (category != null &&
            category != 'All' &&
            item.category.toLowerCase() != category.toLowerCase()) {
          return false;
        }
        if (q.isEmpty) return true;
        return item.title.toLowerCase().contains(q) ||
            item.description.toLowerCase().contains(q) ||
            item.category.toLowerCase().contains(q) ||
            item.ngoName.toLowerCase().contains(q);
      }).toList();

      return ExploreFeedResult(
        categories: ExploreDevFixtures.categories,
        ngos: ngoResult.ngos,
        opportunities: filteredOpportunities,
        isDevelopmentFixture: true,
        backendNotice:
            'Development preview fixtures active. Backend /categories and /ngos connect in Phases 4–5.',
      );
    }

    try {
      final categories = await _remoteDataSource.getCategories();
      final ngoResult = await _ngoRepository.getNgos(
        query: query,
        category: category,
        useDevelopmentFixtures: false,
      );

      return ExploreFeedResult(
        categories: categories,
        ngos: ngoResult.ngos,
        opportunities: const [],
        isDevelopmentFixture: false,
      );
    } on ApiException catch (e) {
      if (e.statusCode == 404) {
        throw const NotFoundFailure(
          'Explore API endpoints (/api/v1/categories, /api/v1/ngos) are not implemented on the backend yet.',
        );
      }
      throw e.toFailure();
    }
  }
}
