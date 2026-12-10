import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../data/admin_panel_remote_datasource.dart';
import '../../domain/entities/admin_entities.dart';

final adminPanelRemoteDataSourceProvider =
    Provider<AdminPanelRemoteDataSource>((ref) {
  return AdminPanelRemoteDataSource(ref.watch(dioClientProvider));
});

final adminDashboardProvider =
    FutureProvider.autoDispose<AdminDashboardEntity>((ref) {
  return ref.watch(adminPanelRemoteDataSourceProvider).getDashboard();
});

final adminUsersSearchProvider =
    NotifierProvider<AdminUsersSearchNotifier, String>(
  AdminUsersSearchNotifier.new,
);

class AdminUsersSearchNotifier extends Notifier<String> {
  @override
  String build() => '';
  void setSearch(String value) => state = value;
}

final adminUsersRoleFilterProvider =
    NotifierProvider<AdminUsersRoleFilterNotifier, String>(
  AdminUsersRoleFilterNotifier.new,
);

class AdminUsersRoleFilterNotifier extends Notifier<String> {
  @override
  String build() => 'ALL';
  void setRole(String value) => state = value;
}

final adminUsersProvider =
    FutureProvider.autoDispose<List<AdminUserEntity>>((ref) {
  final search = ref.watch(adminUsersSearchProvider);
  final role = ref.watch(adminUsersRoleFilterProvider);
  return ref
      .watch(adminPanelRemoteDataSourceProvider)
      .getUsers(search: search, role: role);
});

final adminDonationsSearchProvider =
    NotifierProvider<AdminDonationsSearchNotifier, String>(
  AdminDonationsSearchNotifier.new,
);

class AdminDonationsSearchNotifier extends Notifier<String> {
  @override
  String build() => '';
  void setSearch(String value) => state = value;
}

final adminDonationsStatusFilterProvider =
    NotifierProvider<AdminDonationsStatusFilterNotifier, String>(
  AdminDonationsStatusFilterNotifier.new,
);

class AdminDonationsStatusFilterNotifier extends Notifier<String> {
  @override
  String build() => 'ALL';
  void setStatus(String value) => state = value;
}

final adminDonationsListProvider =
    FutureProvider.autoDispose<List<AdminDonationItemSummary>>((ref) {
  final search = ref.watch(adminDonationsSearchProvider);
  final status = ref.watch(adminDonationsStatusFilterProvider);
  return ref
      .watch(adminPanelRemoteDataSourceProvider)
      .getDonations(search: search, status: status);
});

final adminDistributionsPlaceholderProvider =
    FutureProvider.autoDispose<AdminPlaceholderEntity>((ref) {
  return ref
      .watch(adminPanelRemoteDataSourceProvider)
      .getPlaceholder(ApiEndpoints.adminDistributions);
});

final adminPaymentsPlaceholderProvider =
    FutureProvider.autoDispose<AdminPlaceholderEntity>((ref) {
  return ref
      .watch(adminPanelRemoteDataSourceProvider)
      .getPlaceholder(ApiEndpoints.adminPayments);
});

final adminComplaintsStatusFilterProvider =
    NotifierProvider<AdminComplaintsStatusFilterNotifier, String>(
  AdminComplaintsStatusFilterNotifier.new,
);

class AdminComplaintsStatusFilterNotifier extends Notifier<String> {
  @override
  String build() => 'ALL';
  void setStatus(String value) => state = value;
}

final adminComplaintsProvider =
    FutureProvider.autoDispose<List<AdminComplaintEntity>>((ref) {
  final status = ref.watch(adminComplaintsStatusFilterProvider);
  return ref
      .watch(adminPanelRemoteDataSourceProvider)
      .getComplaints(status: status);
});

final adminCategoriesProvider =
    FutureProvider.autoDispose<List<AdminCategoryEntity>>((ref) {
  return ref.watch(adminPanelRemoteDataSourceProvider).getCategories();
});

final adminReportTypeProvider =
    NotifierProvider<AdminReportTypeNotifier, String>(
  AdminReportTypeNotifier.new,
);

class AdminReportTypeNotifier extends Notifier<String> {
  @override
  String build() => 'donations';
  void setType(String value) => state = value;
}

final adminReportProvider =
    FutureProvider.autoDispose<AdminReportResultEntity>((ref) {
  final type = ref.watch(adminReportTypeProvider);
  return ref.watch(adminPanelRemoteDataSourceProvider).getReport(type: type);
});

final adminAuditLogsProvider =
    FutureProvider.autoDispose<List<AdminAuditLogEntity>>((ref) {
  return ref.watch(adminPanelRemoteDataSourceProvider).getAuditLogs();
});

final adminSettingsProvider =
    FutureProvider.autoDispose<AdminSystemSettingsEntity>((ref) {
  return ref.watch(adminPanelRemoteDataSourceProvider).getSettings();
});
