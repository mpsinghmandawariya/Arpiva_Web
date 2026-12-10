import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/dio_client.dart';
import '../../data/datasources/history_remote_datasource.dart';
import '../../data/repositories/history_repository_impl.dart';
import '../../domain/entities/donation_record_entity.dart';
import '../../domain/repositories/history_repository.dart';
import '../../domain/usecases/get_donation_history.dart';

final historyRemoteDataSourceProvider = Provider<HistoryRemoteDataSource>((ref) {
  return HistoryRemoteDataSource(ref.watch(dioClientProvider));
});

final historyRepositoryProvider = Provider<HistoryRepository>((ref) {
  return HistoryRepositoryImpl(ref.watch(historyRemoteDataSourceProvider));
});

final getDonationHistoryUseCaseProvider = Provider<GetDonationHistoryUseCase>((ref) {
  return GetDonationHistoryUseCase(ref.watch(historyRepositoryProvider));
});

final selectedHistoryBucketProvider =
    NotifierProvider<SelectedHistoryBucketNotifier, DonationHistoryBucket>(
  SelectedHistoryBucketNotifier.new,
);

class SelectedHistoryBucketNotifier extends Notifier<DonationHistoryBucket> {
  @override
  DonationHistoryBucket build() => DonationHistoryBucket.pending;

  void select(DonationHistoryBucket bucket) => state = bucket;
}

final donationHistoryProvider =
    FutureProvider.autoDispose<List<DonationRecordEntity>>((ref) {
  return ref.watch(getDonationHistoryUseCaseProvider).call();
});

final donationDetailsProvider =
    FutureProvider.autoDispose.family<DonationRecordEntity, String>((ref, id) async {
  final list = await ref.watch(donationHistoryProvider.future);
  for (final item in list) {
    if (item.id == id) return item;
  }
  return ref.watch(historyRepositoryProvider).getDonationDetails(id);
});

final donationTrackingProvider =
    FutureProvider.autoDispose.family<DonationTrackingEntity?, String>(
  (ref, id) async {
    try {
      return await ref.watch(historyRemoteDataSourceProvider).getDonationTracking(id);
    } catch (_) {
      return null;
    }
  },
);
