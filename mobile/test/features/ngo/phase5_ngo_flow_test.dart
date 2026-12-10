import 'dart:typed_data';

import 'package:arpiva/app/app.dart';
import 'package:arpiva/features/admin/data/admin_remote_datasource.dart';
import 'package:arpiva/features/admin/presentation/providers/admin_provider.dart';
import 'package:arpiva/features/authentication/domain/entities/user.dart';
import 'package:arpiva/features/authentication/domain/repositories/auth_repository.dart';
import 'package:arpiva/features/authentication/presentation/providers/auth_provider.dart';
import 'package:arpiva/features/donation/domain/entities/donation_draft.dart';
import 'package:arpiva/features/donation/domain/repositories/donation_repository.dart';
import 'package:arpiva/features/donation/presentation/providers/donation_flow_provider.dart';
import 'package:arpiva/features/explore/domain/entities/explore_entities.dart';
import 'package:arpiva/features/ngo/domain/entities/ngo_management_entities.dart';
import 'package:arpiva/features/ngo/domain/repositories/ngo_management_repository.dart';
import 'package:arpiva/features/ngo/presentation/providers/ngo_management_provider.dart';
import 'package:arpiva/features/picker/domain/entities/picker_entities.dart';
import 'package:arpiva/shared/enums/donation_status.dart';
import 'package:arpiva/shared/enums/user_role.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeAuthRepository implements AuthRepository {
  _FakeAuthRepository(this._user);

  final UserEntity _user;

  @override
  Future<UserEntity> getCurrentUser() async => _user;

  @override
  Future<AuthSessionEntity> login({
    required String identifier,
    required String password,
  }) async =>
      AuthSessionEntity(user: _user, accessToken: 'a', refreshToken: 'r');

  @override
  Future<void> logout() async {}

  @override
  Future<AuthSessionEntity> register({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  }) async =>
      AuthSessionEntity(user: _user, accessToken: 'a', refreshToken: 'r');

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
  Future<UserEntity?> restoreSession() async => _user;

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
      _user;
}

class _FakeDonationRepository implements DonationRepository {
  @override
  Future<void> cancelDonation(String id) async {}

  @override
  Future<SavedAddressEntity> createAddress({
    required String addressLine,
    String? landmark,
    required String city,
    required String state,
    required String pincode,
    String? contactNumber,
    bool isDefault = false,
  }) =>
      throw UnimplementedError();

  @override
  Future<CreatedDonationEntity> createDonation(DonationDraftState draft) =>
      throw UnimplementedError();

  @override
  Future<List<SavedAddressEntity>> getAddresses() async => const [];

  @override
  Future<List<CategoryEntity>> getCategories() async => const [
        CategoryEntity(
          id: 'cat-1',
          name: 'Clothes',
          description: 'Clean wearable garments',
        ),
      ];

  @override
  Future<UploadedEvidenceEntity> uploadItemPhoto({
    required String filePath,
    Uint8List? bytes,
    String? filename,
    void Function(double progress)? onProgress,
  }) =>
      throw UnimplementedError();
}

class _FakeNgoManagementRepository implements NgoManagementRepository {
  _FakeNgoManagementRepository({
    MyNgoProfileEntity? initialProfile,
    List<NgoRequirementGroupEntity>? initialRequirements,
    List<NgoIncomingDonationEntity>? initialDonations,
  })  : _profile = initialProfile,
        _requirements = List.of(initialRequirements ?? const []),
        _donations = List.of(initialDonations ?? const []);

  MyNgoProfileEntity? _profile;
  final List<NgoRequirementGroupEntity> _requirements;
  final List<NgoIncomingDonationEntity> _donations;

  @override
  Future<NgoDashboardStatsEntity> getDashboardStats() async =>
      NgoDashboardStatsEntity(
        totalRequests: _donations.length,
        pendingRequests: _donations
            .where((d) => d.status == DonationStatus.pending)
            .length,
        acceptedDonations: _donations
            .where((d) => d.status == DonationStatus.accepted)
            .length,
        upcomingPickups: _donations
            .where((d) =>
                d.status == DonationStatus.pickerAssigned ||
                d.status == DonationStatus.pickedUp ||
                d.status == DonationStatus.inTransit)
            .length,
        itemsReceived: _donations
            .where((d) =>
                d.status == DonationStatus.receiptConfirmed ||
                d.status == DonationStatus.distributed ||
                d.status == DonationStatus.completed)
            .length,
        pendingDistribution: _donations
            .where((d) =>
                d.status == DonationStatus.receiptConfirmed ||
                d.status == DonationStatus.distributed)
            .length,
        completedDonations: _donations
            .where((d) => d.status == DonationStatus.completed)
            .length,
      );

  @override
  Future<MyNgoProfileEntity?> getMyNgo() async => _profile;

  @override
  Future<MyNgoProfileEntity> registerNgo({
    required String organizationName,
    required String description,
    required String location,
    required List<String> acceptedCategories,
    String? registrationNumber,
    String? organizationType,
    DateTime? establishedDate,
    String? addressText,
    String? city,
    String? state,
    String? pincode,
    String? website,
    String? contactPerson,
    String? contactEmail,
    String? contactPhone,
  }) async {
    _profile = MyNgoProfileEntity(
      id: 'ngo-1',
      organizationName: organizationName,
      registrationNumber: registrationNumber,
      organizationType: organizationType,
      establishedDate: establishedDate,
      description: description,
      location: location,
      address: addressText,
      city: city,
      state: state,
      pincode: pincode,
      website: website,
      contactPerson: contactPerson,
      contactEmail: contactEmail,
      contactPhone: contactPhone,
      acceptedCategories: acceptedCategories,
      verificationStatus: NgoVerificationStatus.pending,
      isVerified: false,
      isActive: true,
    );
    return _profile!;
  }

  @override
  Future<MyNgoProfileEntity> updateMyNgo({
    String? organizationName,
    String? description,
    String? location,
    List<String>? acceptedCategories,
    String? organizationType,
    DateTime? establishedDate,
    String? addressText,
    String? city,
    String? state,
    String? pincode,
    String? website,
    String? contactPerson,
    String? contactEmail,
    String? contactPhone,
  }) async {
    _profile = MyNgoProfileEntity(
      id: _profile?.id ?? 'ngo-1',
      organizationName: organizationName ?? _profile!.organizationName,
      registrationNumber: _profile?.registrationNumber,
      organizationType: organizationType ?? _profile?.organizationType,
      establishedDate: establishedDate ?? _profile?.establishedDate,
      description: description ?? _profile!.description,
      location: location ?? _profile!.location,
      address: addressText ?? _profile?.address,
      city: city ?? _profile?.city,
      state: state ?? _profile?.state,
      pincode: pincode ?? _profile?.pincode,
      website: website ?? _profile?.website,
      contactPerson: contactPerson ?? _profile?.contactPerson,
      contactEmail: contactEmail ?? _profile?.contactEmail,
      contactPhone: contactPhone ?? _profile?.contactPhone,
      acceptedCategories: acceptedCategories ?? _profile!.acceptedCategories,
      verificationStatus:
          _profile?.verificationStatus ?? NgoVerificationStatus.pending,
      isVerified: _profile?.isVerified ?? false,
      isActive: true,
    );
    return _profile!;
  }

  @override
  Future<NgoDocumentEntity> uploadLogo({
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async =>
      const NgoDocumentEntity(
        id: 'logo-1',
        documentType: 'NGO_LOGO',
        originalFilename: 'logo.png',
        verificationStatus: NgoVerificationStatus.verified,
        url: '/api/v1/ngos/ngo-1/logo',
      );

  @override
  Future<NgoDocumentEntity> uploadDocument({
    required String documentType,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async =>
      NgoDocumentEntity(
        id: 'doc-1',
        documentType: documentType,
        originalFilename: 'cert.png',
        verificationStatus: NgoVerificationStatus.pending,
        url: '/api/v1/ngos/me/documents/doc-1',
      );

  @override
  Future<List<NgoRequirementGroupEntity>> getMyRequirements() async =>
      List.of(_requirements);

  @override
  Future<NgoRequirementGroupEntity> createRequirement({
    required String title,
    String? description,
    required String categoryId,
    required String itemName,
    required int requiredQuantity,
    required String unit,
  }) async {
    final created = NgoRequirementGroupEntity(
      id: 'req-${_requirements.length + 1}',
      title: title,
      description: description,
      status: 'OPEN',
      items: [
        NgoRequirementLineEntity(
          id: 'line-1',
          itemName: itemName,
          categoryName: 'Clothes',
          requiredQuantity: requiredQuantity,
          receivedQuantity: 0,
          unit: unit,
        ),
      ],
    );
    _requirements.insert(0, created);
    return created;
  }

  @override
  Future<void> closeRequirement(String requirementId) async {
    final idx = _requirements.indexWhere((r) => r.id == requirementId);
    if (idx != -1) {
      final old = _requirements[idx];
      _requirements[idx] = NgoRequirementGroupEntity(
        id: old.id,
        title: old.title,
        description: old.description,
        status: 'CLOSED',
        items: old.items,
      );
    }
  }

  @override
  Future<List<NgoIncomingDonationEntity>> getIncomingDonations({
    String? status,
  }) async {
    if (status == null) return List.of(_donations);
    return _donations.where((d) => d.status.apiValue == status).toList();
  }

  @override
  Future<NgoIncomingDonationEntity> acceptDonation(
    String donationId, {
    String? remarks,
  }) async {
    final idx = _donations.indexWhere((d) => d.id == donationId);
    final old = _donations[idx];
    final updated = NgoIncomingDonationEntity(
      id: old.id,
      donationCode: old.donationCode,
      donorName: old.donorName,
      donorMobile: old.donorMobile,
      pickupAddress: old.pickupAddress,
      status: DonationStatus.accepted,
      pickupDate: old.pickupDate,
      pickupTimeSlot: old.pickupTimeSlot,
      items: old.items,
    );
    _donations[idx] = updated;
    return updated;
  }

  @override
  Future<NgoIncomingDonationEntity> rejectDonation(
    String donationId, {
    required String reason,
  }) async {
    final idx = _donations.indexWhere((d) => d.id == donationId);
    final old = _donations[idx];
    final updated = NgoIncomingDonationEntity(
      id: old.id,
      donationCode: old.donationCode,
      donorName: old.donorName,
      donorMobile: old.donorMobile,
      pickupAddress: old.pickupAddress,
      status: DonationStatus.rejected,
      pickupDate: old.pickupDate,
      pickupTimeSlot: old.pickupTimeSlot,
      items: old.items,
    );
    _donations[idx] = updated;
    return updated;
  }

  @override
  Future<NgoIncomingDonationEntity> confirmReceipt(
    String donationId, {
    String? remarks,
  }) async {
    final idx = _donations.indexWhere((d) => d.id == donationId);
    final old = _donations[idx];
    final updated = NgoIncomingDonationEntity(
      id: old.id,
      donationCode: old.donationCode,
      donorName: old.donorName,
      donorMobile: old.donorMobile,
      pickupAddress: old.pickupAddress,
      status: DonationStatus.receiptConfirmed,
      pickupDate: old.pickupDate,
      pickupTimeSlot: old.pickupTimeSlot,
      items: old.items,
    );
    _donations[idx] = updated;
    return updated;
  }

  @override
  Future<List<NgoPickerEntity>> getPickers() async => const [];

  @override
  Future<NgoPickerEntity> addPicker({
    required String fullName,
    required String email,
    required String mobile,
    required String password,
    required String addressLine,
    required String city,
    required String pincode,
  }) async =>
      NgoPickerEntity(
        id: 'picker-new-1',
        userId: 'picker-user-new',
        fullName: fullName,
        email: email,
        mobile: mobile,
        addressLine: addressLine,
        city: city,
        pincode: pincode,
        isAvailable: true,
        isActive: true,
        isVerified: true,
      );

  @override
  Future<NgoIncomingDonationEntity> assignPicker(
    String donationId, {
    required String pickerId,
    String? notes,
  }) async {
    final idx = _donations.indexWhere((d) => d.id == donationId);
    final old = _donations[idx];
    final updated = NgoIncomingDonationEntity(
      id: old.id,
      donationCode: old.donationCode,
      donorName: old.donorName,
      donorMobile: old.donorMobile,
      pickupAddress: old.pickupAddress,
      status: DonationStatus.pickerAssigned,
      pickupDate: old.pickupDate,
      pickupTimeSlot: old.pickupTimeSlot,
      items: old.items,
      assignedPicker: NgoAssignedPickerSummary(
        assignmentId: 'assign-new',
        assignmentStatus: 'ASSIGNED',
        pickerId: pickerId,
        fullName: 'Assigned Picker',
        isVerified: true,
      ),
    );
    _donations[idx] = updated;
    return updated;
  }

  @override
  Future<NgoIncomingDonationEntity> getDonationDetails(String donationId) async =>
      _donations.firstWhere((d) => d.id == donationId);

  final Map<String, List<NgoDistributionRecordEntity>> _distByDonation = {};

  @override
  Future<List<NgoDistributionDonationEntity>> getDistributions() async {
    return _donations
        .where((d) =>
            d.status == DonationStatus.receiptConfirmed ||
            d.status == DonationStatus.distributed ||
            d.status == DonationStatus.completed)
        .map((d) {
      final recs = _distByDonation[d.id] ?? const [];
      final summary = <NgoDistributionItemSummary>[];
      for (var i = 0; i < d.items.length; i++) {
        final it = d.items[i];
        final itemId = 'item-${d.id}-$i';
        final dist = recs
            .where((r) => r.donationItemId == itemId)
            .fold<int>(0, (s, r) => s + r.distributedQuantity);
        summary.add(
          NgoDistributionItemSummary(
            id: itemId,
            itemName: it.itemName,
            categoryName: it.categoryName,
            receivedQuantity: it.quantity,
            distributedQuantity: dist,
            remainingQuantity: (it.quantity - dist).clamp(0, it.quantity),
            unit: it.unit,
            condition: it.condition,
          ),
        );
      }
      return NgoDistributionDonationEntity(
        donation: d,
        itemsSummary: summary,
        allReconciled:
            summary.isNotEmpty && summary.every((s) => s.remainingQuantity == 0),
        distributions: recs,
      );
    }).toList();
  }

  @override
  Future<NgoEvidenceFileEntity> uploadDistributionProof({
    required String donationId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async =>
      NgoEvidenceFileEntity(
        id: 'dist-ev-1',
        evidenceType: 'DISTRIBUTION_PROOF',
        originalFilename: filename ?? 'dist.jpg',
        url: '/api/v1/uploads/dist-ev-1',
      );

  @override
  Future<NgoDistributionRecordEntity> recordDistribution({
    required String donationId,
    required String donationItemId,
    required int distributedQuantity,
    int? beneficiaryCount,
    String? beneficiarySummary,
    required DateTime distributionDate,
    String? remarks,
    bool markComplete = false,
  }) async {
    final rec = NgoDistributionRecordEntity(
      id: 'dist-${DateTime.now().millisecondsSinceEpoch}',
      donationItemId: donationItemId,
      itemName: 'Item',
      distributedQuantity: distributedQuantity,
      remainingQuantity: 0,
      unit: 'items',
      beneficiaryCount: beneficiaryCount,
      beneficiarySummary: beneficiarySummary,
      distributionDate: distributionDate,
      remarks: remarks,
    );
    _distByDonation.putIfAbsent(donationId, () => []).add(rec);
    final idx = _donations.indexWhere((d) => d.id == donationId);
    if (idx != -1) {
      final old = _donations[idx];
      _donations[idx] = NgoIncomingDonationEntity(
        id: old.id,
        donationCode: old.donationCode,
        donorName: old.donorName,
        status: markComplete
            ? DonationStatus.completed
            : DonationStatus.distributed,
        pickupDate: old.pickupDate,
        pickupTimeSlot: old.pickupTimeSlot,
        items: old.items,
      );
    }
    return rec;
  }

  @override
  Future<NgoIncomingDonationEntity> completeDonation(
    String donationId, {
    String? remarks,
  }) async {
    final idx = _donations.indexWhere((d) => d.id == donationId);
    final old = _donations[idx];
    final updated = NgoIncomingDonationEntity(
      id: old.id,
      donationCode: old.donationCode,
      donorName: old.donorName,
      status: DonationStatus.completed,
      pickupDate: old.pickupDate,
      pickupTimeSlot: old.pickupTimeSlot,
      items: old.items,
    );
    _donations[idx] = updated;
    return updated;
  }

  @override
  Future<NgoReportsEntity> getReports() async => NgoReportsEntity(
        organizationName: _profile?.organizationName ?? 'NGO',
        totalDonations: _donations.length,
      );
}

class _FakeAdminRemoteDataSource implements AdminRemoteDataSource {
  final List<MyNgoProfileEntity> _ngos = [
    const MyNgoProfileEntity(
      id: 'ngo-pending-1',
      organizationName: 'CareCircle Trust',
      registrationNumber: 'REG-2026-88',
      description: 'Community clothing and school supplies drive.',
      location: 'Jaipur',
      acceptedCategories: ['Clothes', 'Books'],
      verificationStatus: NgoVerificationStatus.pending,
      isVerified: false,
      isActive: true,
    ),
  ];

  @override
  Future<List<MyNgoProfileEntity>> getNgos({String? status}) async {
    if (status == null || status == 'ALL') return List.of(_ngos);
    return _ngos.where((n) => n.verificationStatus.apiValue == status).toList();
  }

  @override
  Future<MyNgoProfileEntity> verifyNgo({
    required String ngoId,
    required NgoVerificationStatus status,
    String? reason,
  }) async {
    final idx = _ngos.indexWhere((n) => n.id == ngoId);
    final old = _ngos[idx];
    final updated = MyNgoProfileEntity(
      id: old.id,
      organizationName: old.organizationName,
      registrationNumber: old.registrationNumber,
      description: old.description,
      location: old.location,
      acceptedCategories: old.acceptedCategories,
      verificationStatus: status,
      rejectionReason: reason,
      isVerified: status == NgoVerificationStatus.verified,
      isActive: true,
    );
    _ngos[idx] = updated;
    return updated;
  }

  @override
  Future<List<PickerProfileEntity>> getPickers({
    String? status,
    bool availableOnly = false,
  }) async =>
      const [];

  @override
  Future<PickerProfileEntity> verifyPicker({
    required String pickerId,
    required NgoVerificationStatus status,
    String? reason,
  }) =>
      throw UnimplementedError();

  @override
  Future<List<AdminUnassignedDonationEntity>> getUnassignedDonations() async =>
      const [];

  @override
  Future<List<PickerAssignmentEntity>> getAssignments({String? status}) async =>
      const [];

  @override
  Future<void> assignPicker({
    required String donationId,
    required String pickerId,
    String? notes,
  }) async {}

  @override
  Future<void> reassignPicker({
    required String assignmentId,
    required String pickerId,
    required String reason,
  }) async {}

  @override
  Future<void> cancelAssignment({
    required String assignmentId,
    required String reason,
  }) async {}
}

UserEntity _ngoUser() => const UserEntity(
      id: 'ngo-user-1',
      fullName: 'Meera NGO',
      email: 'meera@ngo.org',
      role: UserRole.ngo,
      active: true,
      emailVerified: true,
    );

UserEntity _adminUser() => const UserEntity(
      id: 'admin-user-1',
      fullName: 'Platform Admin',
      email: 'admin@arpiva.org',
      role: UserRole.admin,
      active: true,
      emailVerified: true,
    );

void main() {
  testWidgets(
      'NGO role routes to NgoDashboardScreen and navigates to registration when profile missing',
      (tester) async {
    final ngoRepo = _FakeNgoManagementRepository();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(_FakeAuthRepository(_ngoUser())),
          donationRepositoryProvider.overrideWithValue(_FakeDonationRepository()),
          ngoManagementRepositoryProvider.overrideWithValue(ngoRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.text('ARPIVA NGO Portal'), findsOneWidget);
    expect(find.text('Register Your Organization'), findsOneWidget);

    await tester.tap(find.text('Complete NGO Registration'));
    await tester.pumpAndSettle();

    expect(find.text('NGO Profile & Verification'), findsOneWidget);
    await tester.enterText(
      find.widgetWithText(TextFormField, 'e.g., Hope Hands Foundation'),
      'Seva Kendra',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'e.g., Jaipur, Rajasthan'),
      'Jaipur',
    );
    await tester.enterText(
      find.widgetWithText(
        TextFormField,
        'Describe your mission and communities served',
      ),
      'Serving winter clothes and school kits to families.',
    );
    await tester.ensureVisible(find.text('Clothes'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Clothes'));
    await tester.pumpAndSettle();
    await tester.drag(
      find.byType(SingleChildScrollView),
      const Offset(0, -400),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Submit Registration'));
    await tester.pumpAndSettle();

    expect(
      find.text('NGO profile submitted for admin verification.'),
      findsOneWidget,
    );
  });

  testWidgets(
      'Verified NGO can manage requirements and accept/reject incoming donations',
      (tester) async {
    final ngoRepo = _FakeNgoManagementRepository(
      initialProfile: const MyNgoProfileEntity(
        id: 'ngo-verified-1',
        organizationName: 'Verified Care NGO',
        description: 'Verified charitable center.',
        location: 'Udaipur',
        acceptedCategories: ['Clothes'],
        verificationStatus: NgoVerificationStatus.verified,
        isVerified: true,
        isActive: true,
      ),
      initialDonations: [
        NgoIncomingDonationEntity(
          id: 'don-1',
          donationCode: 'ARP-2026-0001',
          donorName: 'Asha Sharma',
          donorMobile: '9876543210',
          pickupAddress: '12 Lake Road, Udaipur',
          status: DonationStatus.pending,
          pickupDate: DateTime(2026, 12, 10),
          pickupTimeSlot: '10:00 AM - 01:00 PM',
          items: const [
            NgoIncomingDonationItemEntity(
              itemName: 'Winter Jackets',
              categoryName: 'Clothes',
              quantity: 4,
              unit: 'pieces',
              condition: 'GOOD',
            ),
          ],
        ),
      ],
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(_FakeAuthRepository(_ngoUser())),
          donationRepositoryProvider.overrideWithValue(_FakeDonationRepository()),
          ngoManagementRepositoryProvider.overrideWithValue(ngoRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.text('Verified Care NGO'), findsOneWidget);

    // Navigate to NGO Requirements and create a requirement.
    await tester.tap(find.text('NGO Requirements'));
    await tester.pumpAndSettle();
    expect(find.text('No requirements yet'), findsOneWidget);

    await tester.tap(find.text('Add Requirement').first);
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextFormField, 'e.g., Winter Blankets Drive'),
      'Warm Blankets Drive',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'e.g., Warm Blankets'),
      'Blankets',
    );
    await tester.tap(find.text('Publish'));
    await tester.pumpAndSettle();
    expect(find.text('Warm Blankets Drive'), findsOneWidget);

    // Go back to dashboard, then open Incoming Donations and accept.
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Incoming Donations'));
    await tester.pumpAndSettle();

    expect(find.text('ARP-2026-0001'), findsOneWidget);
    await tester.tap(find.text('Accept'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.widgetWithText(FilledButton, 'Accept'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('No matching donations'), findsOneWidget);
  });

  testWidgets('ADMIN role routes to AdminNgoVerificationScreen and approves NGO',
      (tester) async {
    final adminFake = _FakeAdminRemoteDataSource();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider
              .overrideWithValue(_FakeAuthRepository(_adminUser())),
          adminRemoteDataSourceProvider.overrideWithValue(adminFake),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.text('ARPIVA Admin Verification'), findsOneWidget);
    expect(find.text('CareCircle Trust'), findsOneWidget);

    await tester.tap(find.text('Approve'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.widgetWithText(FilledButton, 'Approve'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('No NGOs in this queue'), findsOneWidget);
  });

  testWidgets(
      'Stage 2 NGO Portal Sidebar navigates Profile, Distribution Management, and Reports cleanly',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    final ngoRepo = _FakeNgoManagementRepository(
      initialProfile: const MyNgoProfileEntity(
        id: 'ngo-verified-1',
        organizationName: 'Verified Care NGO',
        description: 'Community relief and school supplies.',
        location: 'Jaipur, Rajasthan',
        acceptedCategories: ['Clothes', 'Books'],
        verificationStatus: NgoVerificationStatus.verified,
        isVerified: true,
        isActive: true,
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
      ),
      initialDonations: [
        NgoIncomingDonationEntity(
          id: 'don-rec-1',
          donationCode: 'ARP-2026-0701',
          donorName: 'Kavita Mehta',
          status: DonationStatus.receiptConfirmed,
          pickupDate: DateTime(2026, 12, 20),
          pickupTimeSlot: '10:00 AM - 01:00 PM',
          items: const [
            NgoIncomingDonationItemEntity(
              itemName: 'Winter Blankets',
              categoryName: 'Clothes',
              quantity: 10,
              unit: 'pieces',
              condition: 'GOOD',
            ),
          ],
        ),
      ],
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider
              .overrideWithValue(_FakeAuthRepository(_ngoUser())),
          donationRepositoryProvider
              .overrideWithValue(_FakeDonationRepository()),
          ngoManagementRepositoryProvider.overrideWithValue(ngoRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));

    // Verify persistent desktop sidebar and KPI cards on NGO Dashboard.
    expect(find.text('My Profile'), findsOneWidget);
    expect(find.text('Distribution'), findsWidgets);
    expect(find.text('Reports'), findsOneWidget);

    // Navigate to My Profile via sidebar
    await tester.tap(find.text('My Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Organization Information'), findsOneWidget);
    expect(find.text('Address & Contact Details'), findsOneWidget);

    // Navigate to Distribution via sidebar (sidebar ListTile)
    await tester.tap(find.widgetWithText(ListTile, 'Distribution'));
    await tester.pumpAndSettle();
    expect(find.text('ARP-2026-0701'), findsOneWidget);
    expect(find.text('0/10 pieces • 10 left'), findsOneWidget);

    // Record full distribution of 10 pieces
    await tester.tap(find.text('Record Distribution'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save Record'));
    await tester.pumpAndSettle();
    expect(find.text('10/10 pieces • 0 left'), findsOneWidget);

    // Complete lifecycle
    await tester.tap(find.text('Complete Lifecycle'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.widgetWithText(FilledButton, 'Mark Completed'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Completed'), findsWidgets);

    // Navigate to Reports via sidebar
    await tester.tap(find.widgetWithText(ListTile, 'Reports'));
    await tester.pumpAndSettle();
    expect(find.text('Total Donations'), findsOneWidget);
  });
}
