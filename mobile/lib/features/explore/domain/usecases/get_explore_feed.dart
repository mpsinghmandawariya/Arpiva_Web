import '../entities/explore_entities.dart';
import '../repositories/explore_repository.dart';

class GetExploreFeedUseCase {
  const GetExploreFeedUseCase(this._repository);

  final ExploreRepository _repository;

  Future<ExploreFeedResult> call({
    String? query,
    String? category,
    bool useDevelopmentFixtures = false,
  }) {
    return _repository.getExploreFeed(
      query: query,
      category: category,
      useDevelopmentFixtures: useDevelopmentFixtures,
    );
  }
}
