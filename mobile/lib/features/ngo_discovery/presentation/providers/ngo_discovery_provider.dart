import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/dio_client.dart';
import '../../data/datasources/ngo_remote_datasource.dart';
import '../../data/repositories/ngo_discovery_repository_impl.dart';
import '../../domain/entities/ngo_entity.dart';
import '../../domain/repositories/ngo_discovery_repository.dart';
import '../../domain/usecases/get_ngo_details.dart';
import '../../domain/usecases/get_ngos.dart';

final ngoRemoteDataSourceProvider = Provider<NgoRemoteDataSource>((ref) {
  return NgoRemoteDataSource(ref.watch(dioClientProvider));
});

final ngoDiscoveryRepositoryProvider = Provider<NgoDiscoveryRepository>((ref) {
  return NgoDiscoveryRepositoryImpl(ref.watch(ngoRemoteDataSourceProvider));
});

final getNgosUseCaseProvider = Provider<GetNgosUseCase>((ref) {
  return GetNgosUseCase(ref.watch(ngoDiscoveryRepositoryProvider));
});

final getNgoDetailsUseCaseProvider = Provider<GetNgoDetailsUseCase>((ref) {
  return GetNgoDetailsUseCase(ref.watch(ngoDiscoveryRepositoryProvider));
});

class NgoFilterState {
  const NgoFilterState({
    this.query = '',
    this.category = 'All',
    this.verifiedOnly = false,
    this.useDevelopmentFixtures = false,
  });

  final String query;
  final String category;
  final bool verifiedOnly;
  final bool useDevelopmentFixtures;

  NgoFilterState copyWith({
    String? query,
    String? category,
    bool? verifiedOnly,
    bool? useDevelopmentFixtures,
  }) {
    return NgoFilterState(
      query: query ?? this.query,
      category: category ?? this.category,
      verifiedOnly: verifiedOnly ?? this.verifiedOnly,
      useDevelopmentFixtures:
          useDevelopmentFixtures ?? this.useDevelopmentFixtures,
    );
  }
}

final ngoFilterProvider =
    NotifierProvider<NgoFilterNotifier, NgoFilterState>(NgoFilterNotifier.new);

class NgoFilterNotifier extends Notifier<NgoFilterState> {
  @override
  NgoFilterState build() => const NgoFilterState();

  void setQuery(String query) => state = state.copyWith(query: query);
  void setCategory(String category) => state = state.copyWith(category: category);
  void setVerifiedOnly(bool value) => state = state.copyWith(verifiedOnly: value);
  void setUseDevelopmentFixtures(bool value) =>
      state = state.copyWith(useDevelopmentFixtures: value);
  void clearFilters() => state = NgoFilterState(
        useDevelopmentFixtures: state.useDevelopmentFixtures,
      );
}

final ngoListProvider = FutureProvider.autoDispose<NgoDiscoveryResult>((ref) {
  final filter = ref.watch(ngoFilterProvider);
  final useCase = ref.watch(getNgosUseCaseProvider);
  return useCase(
    query: filter.query,
    category: filter.category,
    verifiedOnly: filter.verifiedOnly,
    useDevelopmentFixtures: filter.useDevelopmentFixtures,
  );
});

final ngoDetailsProvider =
    FutureProvider.autoDispose.family<NgoEntity, String>((ref, id) {
  final filter = ref.watch(ngoFilterProvider);
  final useCase = ref.watch(getNgoDetailsUseCaseProvider);
  return useCase(
    id,
    useDevelopmentFixtures: filter.useDevelopmentFixtures,
  );
});
