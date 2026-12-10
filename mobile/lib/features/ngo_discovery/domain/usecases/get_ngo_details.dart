import '../entities/ngo_entity.dart';
import '../repositories/ngo_discovery_repository.dart';

class GetNgoDetailsUseCase {
  const GetNgoDetailsUseCase(this._repository);

  final NgoDiscoveryRepository _repository;

  Future<NgoEntity> call(
    String id, {
    bool useDevelopmentFixtures = false,
  }) {
    return _repository.getNgoDetails(
      id,
      useDevelopmentFixtures: useDevelopmentFixtures,
    );
  }
}
