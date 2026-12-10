import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/cancellable_provider.dart';
import '../../../../core/network/dio_client.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../data/datasources/ngo_management_remote_datasource.dart';
import '../../data/repositories/ngo_management_repository_impl.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../../domain/repositories/ngo_management_repository.dart';

final ngoManagementRemoteDataSourceProvider =
    Provider<NgoManagementRemoteDataSource>((ref) {
  return NgoManagementRemoteDataSource(ref.watch(dioClientProvider));
});

final ngoManagementRepositoryProvider =
    Provider<NgoManagementRepository>((ref) {
  return NgoManagementRepositoryImpl(
    ref.watch(ngoManagementRemoteDataSourceProvider),
  );
});

final myNgoProfileProvider =
    FutureProvider.autoDispose<MyNgoProfileEntity?>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, repo.getMyNgo);
});

final myNgoRequirementsProvider =
    FutureProvider.autoDispose<List<NgoRequirementGroupEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, repo.getMyRequirements);
});

final ngoIncomingStatusFilterProvider =
    NotifierProvider<NgoIncomingStatusFilterNotifier, String>(
  NgoIncomingStatusFilterNotifier.new,
);

class NgoIncomingStatusFilterNotifier extends Notifier<String> {
  @override
  String build() => 'PENDING';

  void setStatus(String status) => state = status;
}

final ngoIncomingDonationsProvider =
    FutureProvider.autoDispose<List<NgoIncomingDonationEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final filter = ref.watch(ngoIncomingStatusFilterProvider);
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(
    ref,
    () => repo.getIncomingDonations(status: filter == 'ALL' ? null : filter),
  );
});

final ngoPickupDonationsProvider =
    FutureProvider.autoDispose<List<NgoIncomingDonationEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, () async {
    final all = await repo.getIncomingDonations();
    return all
        .where((d) =>
            d.status.apiValue == 'ACCEPTED' ||
            d.status.apiValue == 'PICKER_ASSIGNED' ||
            d.status.apiValue == 'PICKED_UP' ||
            d.status.apiValue == 'IN_TRANSIT' ||
            d.status.apiValue == 'DELIVERED' ||
            d.status.apiValue == 'FAILED_PICKUP')
        .toList();
  });
});

final ngoReceivedDonationsProvider =
    FutureProvider.autoDispose<List<NgoIncomingDonationEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, () async {
    final all = await repo.getIncomingDonations();
    return all
        .where((d) =>
            d.status.apiValue == 'DELIVERED' ||
            d.status.apiValue == 'RECEIPT_CONFIRMED')
        .toList();
  });
});

final ngoPickersProvider =
    FutureProvider.autoDispose<List<NgoPickerEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, repo.getPickers);
});

final ngoDashboardStatsProvider =
    FutureProvider.autoDispose<NgoDashboardStatsEntity>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, repo.getDashboardStats);
});

final ngoDonationDetailProvider = FutureProvider.autoDispose
    .family<NgoIncomingDonationEntity, String>((ref, donationId) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, () => repo.getDonationDetails(donationId));
});

final ngoDistributionsProvider =
    FutureProvider.autoDispose<List<NgoDistributionDonationEntity>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, repo.getDistributions);
});

final ngoReportsProvider = FutureProvider.autoDispose<NgoReportsEntity>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final repo = ref.watch(ngoManagementRepositoryProvider);
  return runCachedCancellable(ref, repo.getReports);
});

class NgoNotificationItem {
  const NgoNotificationItem({
    required this.id,
    required this.title,
    required this.message,
    required this.isRead,
    required this.createdAt,
  });

  final String id;
  final String title;
  final String message;
  final bool isRead;
  final DateTime createdAt;

  factory NgoNotificationItem.fromJson(Map<String, dynamic> json) {
    return NgoNotificationItem(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? 'Notification').toString(),
      message: (json['message'] ?? '').toString(),
      isRead: json['isRead'] as bool? ?? false,
      createdAt:
          DateTime.tryParse((json['createdAt'] as String?) ?? '') ?? DateTime.now(),
    );
  }
}

final ngoNotificationsProvider =
    FutureProvider.autoDispose<List<NgoNotificationItem>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final dio = ref.watch(dioClientProvider);
  return runCachedCancellable(ref, () async {
    final res = await dio.get<dynamic>(ApiEndpoints.notifications);
    final list = res.data is List ? res.data as List<dynamic> : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(NgoNotificationItem.fromJson)
        .toList();
  });
});

class NgoMoneyQrRecord {
  const NgoMoneyQrRecord({
    required this.id,
    required this.referenceCode,
    required this.amountInr,
    required this.upiIdUsed,
    required this.status,
    required this.donorName,
    required this.createdAt,
    this.donorNote,
  });

  final String id;
  final String referenceCode;
  final int amountInr;
  final String upiIdUsed;
  final String status;
  final String donorName;
  final DateTime createdAt;
  final String? donorNote;

  factory NgoMoneyQrRecord.fromJson(Map<String, dynamic> json) {
    final donor = json['donor'] as Map<String, dynamic>?;
    return NgoMoneyQrRecord(
      id: (json['id'] ?? '').toString(),
      referenceCode: (json['referenceCode'] ?? '').toString(),
      amountInr: (json['amountInr'] as num?)?.toInt() ?? 0,
      upiIdUsed: (json['upiIdUsed'] ?? '').toString(),
      status: (json['status'] ?? 'QR_GENERATED').toString(),
      donorName: (donor?['fullName'] ?? 'Donor').toString(),
      donorNote: json['donorNote'] as String?,
      createdAt:
          DateTime.tryParse((json['createdAt'] as String?) ?? '') ?? DateTime.now(),
    );
  }
}

class NgoMoneySummary {
  const NgoMoneySummary({
    required this.organizationName,
    this.upiId,
    this.upiMerchantName,
    this.records = const [],
  });

  final String organizationName;
  final String? upiId;
  final String? upiMerchantName;
  final List<NgoMoneyQrRecord> records;

  factory NgoMoneySummary.fromJson(Map<String, dynamic> json) {
    final rawList = json['records'] as List<dynamic>? ?? const [];
    return NgoMoneySummary(
      organizationName: (json['organizationName'] ?? 'NGO').toString(),
      upiId: json['upiId'] as String?,
      upiMerchantName: json['upiMerchantName'] as String?,
      records: rawList
          .whereType<Map<String, dynamic>>()
          .map(NgoMoneyQrRecord.fromJson)
          .toList(),
    );
  }
}

final ngoMoneyDonationsProvider =
    FutureProvider.autoDispose<NgoMoneySummary>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final dio = ref.watch(dioClientProvider);
  return runCachedCancellable(ref, () async {
    final res =
        await dio.get<Map<String, dynamic>>(ApiEndpoints.ngoMoneyDonations);
    return NgoMoneySummary.fromJson(res.data ?? const {});
  });
});
