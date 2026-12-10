import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/dio_client.dart';
import '../../../ngo_discovery/presentation/providers/ngo_discovery_provider.dart';
import '../../data/datasources/explore_remote_datasource.dart';
import '../../data/repositories/explore_repository_impl.dart';
import '../../domain/entities/explore_entities.dart';
import '../../domain/repositories/explore_repository.dart';
import '../../domain/usecases/get_explore_feed.dart';

final exploreRemoteDataSourceProvider = Provider<ExploreRemoteDataSource>((ref) {
  return ExploreRemoteDataSource(ref.watch(dioClientProvider));
});

final exploreRepositoryProvider = Provider<ExploreRepository>((ref) {
  return ExploreRepositoryImpl(
    remoteDataSource: ref.watch(exploreRemoteDataSourceProvider),
    ngoRepository: ref.watch(ngoDiscoveryRepositoryProvider),
  );
});

final getExploreFeedUseCaseProvider = Provider<GetExploreFeedUseCase>((ref) {
  return GetExploreFeedUseCase(ref.watch(exploreRepositoryProvider));
});

class ExploreFilterState {
  const ExploreFilterState({
    this.query = '',
    this.selectedCategory = 'All',
    this.useDevelopmentFixtures = false,
  });

  final String query;
  final String selectedCategory;
  final bool useDevelopmentFixtures;

  ExploreFilterState copyWith({
    String? query,
    String? selectedCategory,
    bool? useDevelopmentFixtures,
  }) {
    return ExploreFilterState(
      query: query ?? this.query,
      selectedCategory: selectedCategory ?? this.selectedCategory,
      useDevelopmentFixtures:
          useDevelopmentFixtures ?? this.useDevelopmentFixtures,
    );
  }
}

final exploreFilterProvider =
    NotifierProvider<ExploreFilterNotifier, ExploreFilterState>(
  ExploreFilterNotifier.new,
);

class ExploreFilterNotifier extends Notifier<ExploreFilterState> {
  @override
  ExploreFilterState build() => const ExploreFilterState();

  void setQuery(String query) => state = state.copyWith(query: query);
  void setCategory(String category) =>
      state = state.copyWith(selectedCategory: category);
  void setUseDevelopmentFixtures(bool value) =>
      state = state.copyWith(useDevelopmentFixtures: value);
  void clearFilters() => state = ExploreFilterState(
        useDevelopmentFixtures: state.useDevelopmentFixtures,
      );
}

final exploreFeedProvider = FutureProvider.autoDispose<ExploreFeedResult>((ref) {
  final filter = ref.watch(exploreFilterProvider);
  final useCase = ref.watch(getExploreFeedUseCaseProvider);
  return useCase(
    query: filter.query,
    category: filter.selectedCategory,
    useDevelopmentFixtures: filter.useDevelopmentFixtures,
  );
});
