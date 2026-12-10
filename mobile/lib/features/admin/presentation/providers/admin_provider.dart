import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/dio_client.dart';
import '../../../ngo/domain/entities/ngo_management_entities.dart';
import '../../../picker/domain/entities/picker_entities.dart';
import '../../data/admin_remote_datasource.dart';

final adminRemoteDataSourceProvider = Provider<AdminRemoteDataSource>((ref) {
  return AdminRemoteDataSource(ref.watch(dioClientProvider));
});

final adminNgoStatusFilterProvider =
    NotifierProvider<AdminNgoStatusFilterNotifier, String>(
  AdminNgoStatusFilterNotifier.new,
);

class AdminNgoStatusFilterNotifier extends Notifier<String> {
  @override
  String build() => 'PENDING';

  void setFilter(String status) => state = status;
}

final adminNgosProvider =
    FutureProvider.autoDispose<List<MyNgoProfileEntity>>((ref) {
  final filter = ref.watch(adminNgoStatusFilterProvider);
  return ref.watch(adminRemoteDataSourceProvider).getNgos(status: filter);
});

final adminPickerStatusFilterProvider =
    NotifierProvider<AdminPickerStatusFilterNotifier, String>(
  AdminPickerStatusFilterNotifier.new,
);

class AdminPickerStatusFilterNotifier extends Notifier<String> {
  @override
  String build() => 'PENDING';

  void setFilter(String status) => state = status;
}

final adminPickersProvider =
    FutureProvider.autoDispose<List<PickerProfileEntity>>((ref) {
  final filter = ref.watch(adminPickerStatusFilterProvider);
  return ref.watch(adminRemoteDataSourceProvider).getPickers(status: filter);
});

final adminAvailablePickersProvider =
    FutureProvider.autoDispose<List<PickerProfileEntity>>((ref) {
  return ref
      .watch(adminRemoteDataSourceProvider)
      .getPickers(status: 'VERIFIED', availableOnly: true);
});

final adminUnassignedDonationsProvider =
    FutureProvider.autoDispose<List<AdminUnassignedDonationEntity>>((ref) {
  return ref.watch(adminRemoteDataSourceProvider).getUnassignedDonations();
});

final adminAssignmentsProvider =
    FutureProvider.autoDispose<List<PickerAssignmentEntity>>((ref) {
  return ref.watch(adminRemoteDataSourceProvider).getAssignments();
});
