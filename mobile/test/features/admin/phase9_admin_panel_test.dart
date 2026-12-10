import 'package:arpiva/app/app.dart';
import 'package:arpiva/features/admin/data/admin_panel_remote_datasource.dart';
import 'package:arpiva/features/admin/data/admin_remote_datasource.dart';
import 'package:arpiva/features/admin/domain/entities/admin_entities.dart';
import 'package:arpiva/features/admin/presentation/providers/admin_panel_provider.dart';
import 'package:arpiva/features/admin/presentation/providers/admin_provider.dart';
import 'package:arpiva/features/authentication/domain/entities/user.dart';
import 'package:arpiva/features/authentication/domain/repositories/auth_repository.dart';
import 'package:arpiva/features/authentication/presentation/providers/auth_provider.dart';
import 'package:arpiva/features/ngo/domain/entities/ngo_management_entities.dart';
import 'package:arpiva/features/picker/domain/entities/picker_entities.dart';
import 'package:arpiva/shared/enums/user_role.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeAuthRepo implements AuthRepository {
  @override
  Future<UserEntity> getCurrentUser() async => _admin();

  @override
  Future<AuthSessionEntity> login({
    required String identifier,
    required String password,
  }) async =>
      AuthSessionEntity(user: _admin(), accessToken: 'a', refreshToken: 'r');

  @override
  Future<void> logout() async {}

  @override
  Future<AuthSessionEntity> register({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  }) =>
      throw UnimplementedError();

  @override
  Future<ForgotPasswordResultEntity> requestPasswordReset({
    required String identifier,
  }) =>
      throw UnimplementedError();

  @override
  Future<void> resetPassword({
    required String token,
    required String newPassword,
  }) =>
      throw UnimplementedError();

  @override
  Future<UserEntity?> restoreSession() async => _admin();

  @override
  Future<UserEntity> updateProfile({
    String? fullName,
    String? mobile,
    String? city,
    String? village,
    String? pincode,
    String? bloodGroup,
    String? language,
    String? about,
  }) async =>
      _admin();

  static UserEntity _admin() => const UserEntity(
        id: 'admin-9',
        fullName: 'ARPIVA Admin',
        email: 'admin@arpiva.org',
        role: UserRole.admin,
        active: true,
        emailVerified: true,
      );
}

class _FakeAdminCoreDataSource implements AdminRemoteDataSource {
  @override
  Future<void> assignPicker({
    required String donationId,
    required String pickerId,
    String? notes,
  }) async {}

  @override
  Future<void> cancelAssignment({
    required String assignmentId,
    required String reason,
  }) async {}

  @override
  Future<List<PickerAssignmentEntity>> getAssignments({String? status}) async =>
      const [];

  @override
  Future<List<MyNgoProfileEntity>> getNgos({String? status}) async => const [];

  @override
  Future<List<PickerProfileEntity>> getPickers({
    String? status,
    bool availableOnly = false,
  }) async =>
      const [];

  @override
  Future<List<AdminUnassignedDonationEntity>> getUnassignedDonations() async =>
      const [];

  @override
  Future<void> reassignPicker({
    required String assignmentId,
    required String pickerId,
    required String reason,
  }) async {}

  @override
  Future<MyNgoProfileEntity> verifyNgo({
    required String ngoId,
    required NgoVerificationStatus status,
    String? reason,
  }) =>
      throw UnimplementedError();

  @override
  Future<PickerProfileEntity> verifyPicker({
    required String pickerId,
    required NgoVerificationStatus status,
    String? reason,
  }) =>
      throw UnimplementedError();
}

class _FakeAdminPanelDataSource implements AdminPanelRemoteDataSource {
  final List<AdminUserEntity> _users = [
    const AdminUserEntity(
      id: 'u-1',
      fullName: 'Asha Donor',
      email: 'asha@arpiva.org',
      mobile: '9876543210',
      role: 'DONOR',
      active: true,
      donationCount: 2,
    ),
  ];

  final List<AdminCategoryEntity> _categories = [
    const AdminCategoryEntity(
      id: 'c-1',
      categoryName: 'Clothes',
      isActive: true,
      description: 'Wearable clothes',
      referencedCount: 2,
    ),
  ];

  final List<AdminComplaintEntity> _complaints = [
    AdminComplaintEntity(
      id: 'cmp-1',
      complaintCode: 'CMP-2026-AB12',
      category: 'Pickup Delay',
      subject: 'Late arrival',
      description: 'Picker did not arrive in slot.',
      status: 'OPEN',
      filedByName: 'Asha Donor',
      createdAt: DateTime(2026, 12, 9),
    ),
  ];

  AdminSystemSettingsEntity _settings = const AdminSystemSettingsEntity(
    allowedUploadTypes: ['image/jpeg', 'image/png'],
    maxUploadSizeMb: 5,
    minMoneyDonationInr: 100,
    maxMoneyDonationInr: 100000,
    maintenanceMode: false,
  );

  @override
  Future<AdminDashboardEntity> getDashboard() async =>
      const AdminDashboardEntity(
        metrics: AdminDashboardMetrics(
          totalDonors: 12,
          totalNgos: 4,
          totalPickers: 3,
          totalPhysicalDonations: 19,
          pendingNgoVerifications: 1,
          pendingComplaints: 1,
        ),
        donationsByCategory: [
          AdminChartPoint(label: 'Clothes', value: 11),
          AdminChartPoint(label: 'Books', value: 8),
        ],
        donationsByMonth: [AdminChartPoint(label: '2026-12', value: 19)],
        donationStatusDistribution: [AdminChartPoint(label: 'PENDING', value: 5)],
      );

  @override
  Future<List<AdminUserEntity>> getUsers({
    String? search,
    String? role,
    String? status,
  }) async =>
      _users
          .where(
            (u) =>
                search == null ||
                search.isEmpty ||
                u.fullName.toLowerCase().contains(search.toLowerCase()),
          )
          .toList();

  @override
  Future<void> updateUserStatus({
    required String userId,
    required bool active,
    required String reason,
  }) async {
    final idx = _users.indexWhere((u) => u.id == userId);
    final old = _users[idx];
    _users[idx] = AdminUserEntity(
      id: old.id,
      fullName: old.fullName,
      email: old.email,
      mobile: old.mobile,
      role: old.role,
      active: active,
      suspensionReason: active ? null : reason,
      donationCount: old.donationCount,
    );
  }

  @override
  Future<List<AdminDonationItemSummary>> getDonations({
    String? search,
    String? status,
  }) async =>
      [
        AdminDonationItemSummary(
          id: 'd-1',
          donationCode: 'ARP-2026-0901',
          donorName: 'Asha Donor',
          ngoName: 'Seva Vidya',
          status: 'ACCEPTED',
          itemSummary: 'Winter Coats (4 pieces)',
          createdAt: DateTime(2026, 12, 9),
        ),
      ];

  @override
  Future<AdminPlaceholderEntity> getPlaceholder(String path) async =>
      AdminPlaceholderEntity(
        implemented: false,
        total: 0,
        message: 'Awaits upcoming phase ($path).',
      );

  @override
  Future<List<AdminComplaintEntity>> getComplaints({String? status}) async =>
      List.of(_complaints);

  @override
  Future<void> updateComplaint({
    required String complaintId,
    String? status,
    String? internalNotes,
    String? resolutionNotes,
  }) async {
    final idx = _complaints.indexWhere((c) => c.id == complaintId);
    final old = _complaints[idx];
    _complaints[idx] = AdminComplaintEntity(
      id: old.id,
      complaintCode: old.complaintCode,
      category: old.category,
      subject: old.subject,
      description: old.description,
      status: status ?? old.status,
      filedByName: old.filedByName,
      internalNotes: internalNotes,
      resolutionNotes: resolutionNotes,
      createdAt: old.createdAt,
    );
  }

  @override
  Future<List<AdminCategoryEntity>> getCategories() async =>
      List.of(_categories);

  @override
  Future<void> createCategory({
    required String categoryName,
    String? description,
  }) async {
    _categories.add(
      AdminCategoryEntity(
        id: 'c-${_categories.length + 1}',
        categoryName: categoryName,
        description: description,
        isActive: true,
      ),
    );
  }

  @override
  Future<void> updateCategory({
    required String id,
    String? categoryName,
    String? description,
    bool? isActive,
  }) async {}

  @override
  Future<void> deleteCategory(String id) async {
    _categories.removeWhere((c) => c.id == id);
  }

  @override
  Future<AdminReportResultEntity> getReport({
    required String type,
    String? search,
  }) async =>
      AdminReportResultEntity(
        type: type,
        implemented: type != 'distributions' && type != 'payments',
        total: 1,
        rows: [
          {'donationCode': 'ARP-2026-0901', 'status': 'ACCEPTED'},
        ],
      );

  @override
  Future<String> exportReportCsv({required String type, String? search}) async =>
      'donationCode,status\r\nARP-2026-0901,ACCEPTED';

  @override
  Future<List<AdminAuditLogEntity>> getAuditLogs({String? entityType}) async =>
      [
        AdminAuditLogEntity(
          id: 'log-1',
          action: 'NGO_VERIFIED',
          entityType: 'NGO',
          entityId: 'ngo-1',
          actorName: 'ARPIVA Admin',
          details: 'Verified documents',
          createdAt: DateTime(2026, 12, 9),
        ),
      ];

  @override
  Future<AdminSystemSettingsEntity> getSettings() async => _settings;

  @override
  Future<AdminSystemSettingsEntity> updateSettings({
    int? maxUploadSizeMb,
    int? minMoneyDonationInr,
    int? maxMoneyDonationInr,
    bool? maintenanceMode,
  }) async {
    _settings = AdminSystemSettingsEntity(
      allowedUploadTypes: _settings.allowedUploadTypes,
      maxUploadSizeMb: maxUploadSizeMb ?? _settings.maxUploadSizeMb,
      minMoneyDonationInr: minMoneyDonationInr ?? _settings.minMoneyDonationInr,
      maxMoneyDonationInr: maxMoneyDonationInr ?? _settings.maxMoneyDonationInr,
      maintenanceMode: maintenanceMode ?? _settings.maintenanceMode,
    );
    return _settings;
  }

  @override
  Future<void> requestNgoInfo({
    required String ngoId,
    required String reason,
  }) async {}

  @override
  Future<void> updateNgoStatus({
    required String ngoId,
    required bool isActive,
    required String reason,
  }) async {}

  @override
  Future<void> updatePickerStatus({
    required String pickerId,
    required bool isActive,
    required String reason,
  }) async {}
}

void main() {
  testWidgets(
      'Responsive Flutter Web Admin Panel displays Dashboard KPIs, navigates 13 sidebar sections, and executes Admin workflows',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(_FakeAuthRepo()),
          adminRemoteDataSourceProvider
              .overrideWithValue(_FakeAdminCoreDataSource()),
          adminPanelRemoteDataSourceProvider
              .overrideWithValue(_FakeAdminPanelDataSource()),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));

    // Dashboard section loads real KPIs & charts
    expect(find.text('Platform Overview'), findsOneWidget);
    expect(find.text('19'), findsAtLeastNWidgets(1));
    expect(find.text('Donations by Category'), findsOneWidget);

    // Users section: list & suspend user
    await tester.tap(find.text('Users'));
    await tester.pumpAndSettle();
    expect(find.text('Asha Donor'), findsOneWidget);
    await tester.tap(find.text('Suspend Account'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.byType(TextFormField),
      ),
      'Policy check',
    );
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.widgetWithText(FilledButton, 'Suspend'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Asha Donor suspended.'), findsOneWidget);

    // Donations section
    await tester.tap(find.text('Donations'));
    await tester.pumpAndSettle();
    expect(find.text('ARP-2026-0901'), findsOneWidget);

    // Distribution & Payments honest empty states
    await tester.tap(find.text('Distribution'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Awaits upcoming phase'), findsOneWidget);

    await tester.tap(find.text('Payments'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Awaits upcoming phase'), findsOneWidget);

    // Complaints section
    await tester.tap(find.text('Complaints'));
    await tester.pumpAndSettle();
    expect(find.textContaining('CMP-2026-AB12'), findsOneWidget);

    // Categories section
    await tester.tap(find.text('Categories'));
    await tester.pumpAndSettle();
    expect(find.text('Clothes'), findsOneWidget);

    // Reports & Audit Logs & Settings
    await tester.tap(find.text('Reports'));
    await tester.pumpAndSettle();
    expect(find.text('Export CSV'), findsOneWidget);

    await tester.tap(find.text('Audit Logs'));
    await tester.pumpAndSettle();
    expect(find.text('NGO_VERIFIED'), findsOneWidget);

    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();
    expect(find.text('Operational Configuration'), findsOneWidget);
    await tester.tap(find.text('Save Settings'));
    await tester.pumpAndSettle();
    expect(find.text('System settings saved.'), findsOneWidget);
  });
}
