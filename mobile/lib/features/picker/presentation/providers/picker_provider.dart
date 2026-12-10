import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/cancellable_provider.dart';
import '../../../../core/network/dio_client.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../data/datasources/picker_remote_datasource.dart';
import '../../data/repositories/picker_repository_impl.dart';
import '../../domain/entities/picker_entities.dart';
import '../../domain/repositories/picker_repository.dart';

final pickerRemoteDataSourceProvider = Provider<PickerRemoteDataSource>((ref) {
  return PickerRemoteDataSource(ref.watch(dioClientProvider));
});

final pickerRepositoryProvider = Provider<PickerRepository>((ref) {
  return PickerRepositoryImpl(ref.watch(pickerRemoteDataSourceProvider));
});

final myPickerProfileProvider =
    FutureProvider.autoDispose<PickerProfileEntity?>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(pickerRepositoryProvider);
  return runCachedCancellable(ref, repo.getMyProfile);
});

final pickerAssignmentFilterProvider =
    NotifierProvider<PickerAssignmentFilterNotifier, String>(
  PickerAssignmentFilterNotifier.new,
);

class PickerAssignmentFilterNotifier extends Notifier<String> {
  @override
  String build() => 'ALL';

  void setFilter(String status) => state = status;
}

final pickerAssignmentsProvider =
    FutureProvider.autoDispose<List<PickerAssignmentEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final filter = ref.watch(pickerAssignmentFilterProvider);
  final repo = ref.watch(pickerRepositoryProvider);
  return runCachedCancellable(
    ref,
    () => repo.getMyAssignments(status: filter == 'ALL' ? null : filter),
  );
});

final pickerAllMyAssignmentsProvider =
    FutureProvider.autoDispose<List<PickerAssignmentEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(pickerRepositoryProvider);
  return runCachedCancellable(ref, () => repo.getMyAssignments());
});

final pickerAssignmentDetailsProvider =
    FutureProvider.autoDispose.family<PickerAssignmentEntity, String>(
  (ref, assignmentId) {
    ref.watch(authProvider.select((s) => s.user?.id));
    final repo = ref.watch(pickerRepositoryProvider);
    return runCachedCancellable(
      ref,
      () => repo.getAssignmentDetails(assignmentId),
    );
  },
);

final pickerAvailableDonationsProvider =
    FutureProvider.autoDispose<List<AvailablePickupDonationEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(pickerRepositoryProvider);
  return runCachedCancellable(ref, repo.getAvailableDonations);
});
