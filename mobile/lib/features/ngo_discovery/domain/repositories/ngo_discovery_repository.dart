import '../entities/ngo_entity.dart';

abstract class NgoDiscoveryRepository {
  Future<NgoDiscoveryResult> getNgos({
    String? query,
    String? category,
    bool verifiedOnly = false,
    bool useDevelopmentFixtures = false,
  });

  Future<NgoEntity> getNgoDetails(
    String id, {
    bool useDevelopmentFixtures = false,
  });
}
