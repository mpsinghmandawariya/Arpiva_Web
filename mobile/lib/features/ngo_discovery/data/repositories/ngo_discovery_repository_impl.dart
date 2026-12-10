import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../domain/entities/ngo_entity.dart';
import '../../domain/repositories/ngo_discovery_repository.dart';
import '../datasources/ngo_remote_datasource.dart';
import '../fixtures/ngo_dev_fixtures.dart';

class NgoDiscoveryRepositoryImpl implements NgoDiscoveryRepository {
  const NgoDiscoveryRepositoryImpl(this._remoteDataSource);

  final NgoRemoteDataSource _remoteDataSource;

  @override
  Future<NgoDiscoveryResult> getNgos({
    String? query,
    String? category,
    bool verifiedOnly = false,
    bool useDevelopmentFixtures = false,
  }) async {
    if (useDevelopmentFixtures) {
      final filtered = _filterFixtures(
        NgoDevFixtures.sampleNgos,
        query: query,
        category: category,
        verifiedOnly: verifiedOnly,
      );
      return NgoDiscoveryResult(
        ngos: filtered,
        isDevelopmentFixture: true,
        backendNotice:
            'Development preview fixtures active. Real NGO listings connect in Phase 5.',
      );
    }

    try {
      final ngos = await _remoteDataSource.getNgos(
        query: query,
        category: category,
        verifiedOnly: verifiedOnly,
      );
      return NgoDiscoveryResult(ngos: ngos, isDevelopmentFixture: false);
    } on ApiException catch (e) {
      if (e.statusCode == 404) {
        throw const NotFoundFailure(
          'NGO discovery endpoint (/api/v1/ngos) is not implemented on the backend yet.',
        );
      }
      throw e.toFailure();
    }
  }

  @override
  Future<NgoEntity> getNgoDetails(
    String id, {
    bool useDevelopmentFixtures = false,
  }) async {
    if (useDevelopmentFixtures) {
      return NgoDevFixtures.sampleNgos.firstWhere(
        (ngo) => ngo.id == id,
        orElse: () => throw const NotFoundFailure('Preview NGO not found.'),
      );
    }

    try {
      final ngo = await _remoteDataSource.getNgoDetails(id);
      if (ngo.requirements.isNotEmpty) {
        return ngo;
      }
      try {
        final requirements = await _remoteDataSource.getNgoRequirements(id);
        return NgoEntity(
          id: ngo.id,
          name: ngo.name,
          description: ngo.description,
          location: ngo.location,
          isVerified: ngo.isVerified,
          acceptedCategories: ngo.acceptedCategories,
          imageUrl: ngo.imageUrl,
          address: ngo.address,
          contactEmail: ngo.contactEmail,
          contactPhone: ngo.contactPhone,
          requirements: requirements,
        );
      } on ApiException {
        return ngo;
      }
    } on ApiException catch (e) {
      if (e.statusCode == 404) {
        throw const NotFoundFailure(
          'NGO details endpoint (/api/v1/ngos/:id) is not implemented on the backend yet.',
        );
      }
      throw e.toFailure();
    }
  }

  List<NgoEntity> _filterFixtures(
    List<NgoEntity> items, {
    String? query,
    String? category,
    bool verifiedOnly = false,
  }) {
    final q = query?.trim().toLowerCase() ?? '';
    return items.where((ngo) {
      if (verifiedOnly && !ngo.isVerified) return false;
      if (category != null &&
          category != 'All' &&
          !ngo.acceptedCategories
              .any((c) => c.toLowerCase() == category.toLowerCase())) {
        return false;
      }
      if (q.isEmpty) return true;
      return ngo.name.toLowerCase().contains(q) ||
          ngo.location.toLowerCase().contains(q) ||
          ngo.description.toLowerCase().contains(q) ||
          ngo.acceptedCategories.any((c) => c.toLowerCase().contains(q));
    }).toList();
  }
}
