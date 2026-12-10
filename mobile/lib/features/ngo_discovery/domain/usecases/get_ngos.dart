import '../entities/ngo_entity.dart';
import '../repositories/ngo_discovery_repository.dart';

class GetNgosUseCase {
  const GetNgosUseCase(this._repository);

  final NgoDiscoveryRepository _repository;

  Future<NgoDiscoveryResult> call({
    String? query,
    String? category,
    bool verifiedOnly = false,
    bool useDevelopmentFixtures = false,
  }) {
    return _repository.getNgos(
      query: query,
      category: category,
      verifiedOnly: verifiedOnly,
      useDevelopmentFixtures: useDevelopmentFixtures,
    );
  }
}
