import '../entities/explore_entities.dart';

abstract class ExploreRepository {
  Future<ExploreFeedResult> getExploreFeed({
    String? query,
    String? category,
    bool useDevelopmentFixtures = false,
  });
}
