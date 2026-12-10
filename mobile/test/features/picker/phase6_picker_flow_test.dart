import 'dart:typed_data';

import 'package:arpiva/app/app.dart';
import 'package:arpiva/features/admin/data/admin_remote_datasource.dart';
import 'package:arpiva/features/admin/presentation/providers/admin_provider.dart';
import 'package:arpiva/features/authentication/domain/entities/user.dart';
import 'package:arpiva/features/authentication/domain/repositories/auth_repository.dart';
import 'package:arpiva/features/authentication/presentation/providers/auth_provider.dart';
import 'package:arpiva/features/ngo/domain/entities/ngo_management_entities.dart';
import 'package:arpiva/features/ngo/domain/repositories/ngo_management_repository.dart';
import 'package:arpiva/features/ngo/presentation/providers/ngo_management_provider.dart';
import 'package:arpiva/features/picker/domain/entities/picker_entities.dart';
import 'package:arpiva/features/picker/domain/repositories/picker_repository.dart';
import 'package:arpiva/features/picker/presentation/providers/picker_provider.dart';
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

class _FakePickerRepository implements PickerRepository {
  _FakePickerRepository({
    PickerProfileEntity? initialProfile,
    List<PickerAssignmentEntity>? initialAssignments,
  })  : _profile = initialProfile,
        _assignments = List.of(initialAssignments ?? const []);

  PickerProfileEntity? _profile;
  final List<PickerAssignmentEntity> _assignments;

  @override
  Future<PickerProfileEntity?> getMyProfile() async => _profile;

  @override
  Future<PickerProfileEntity> registerPicker({
    required String fullName,
    required String mobile,
    required String addressLine,
    required String city,
    required String pincode,
  }) async {
    _profile = PickerProfileEntity(
      id: 'picker-1',
      fullName: fullName,
      mobile: mobile,
      addressLine: addressLine,
      city: city,
      pincode: pincode,
      isAvailable: true,
      isActive: true,
      verificationStatus: NgoVerificationStatus.pending,
      isVerified: false,
    );
    return _profile!;
  }

  @override
  Future<PickerProfileEntity> updateMyProfile({
    String? fullName,
    String? mobile,
    String? addressLine,
    String? city,
    String? pincode,
  }) async =>
      _profile!;

  @override
  Future<PickerProfileEntity> updateAvailability(bool isAvailable) async {
    _profile = PickerProfileEntity(
      id: _profile!.id,
      fullName: _profile!.fullName,
      mobile: _profile!.mobile,
      addressLine: _profile!.addressLine,
      city: _profile!.city,
      pincode: _profile!.pincode,
      isAvailable: isAvailable,
      isActive: _profile!.isActive,
      verificationStatus: _profile!.verificationStatus,
      isVerified: _profile!.isVerified,
      dashboard: _profile!.dashboard,
    );
    return _profile!;
  }

  @override
  Future<PickerDocumentEntity> uploadDocument({
    required String documentType,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async =>
      PickerDocumentEntity(
        id: 'pdoc-1',
        documentType: documentType,
        originalFilename: 'id.png',
        verificationStatus: NgoVerificationStatus.pending,
        url: '/api/v1/pickers/me/documents/pdoc-1',
      );

  @override
  Future<List<AvailablePickupDonationEntity>> getAvailableDonations() async =>
      const [];

  @override
  Future<PickerAssignmentEntity> pickDonation(
    String donationId, {
    String? notes,
  }) =>
      throw UnimplementedError();

  @override
  Future<List<PickerAssignmentEntity>> getMyAssignments({String? status}) async {
    if (status == null) return List.of(_assignments);
    return _assignments.where((a) => a.status.apiValue == status).toList();
  }

  @override
  Future<PickerAssignmentEntity> getAssignmentDetails(String assignmentId) async =>
      _assignments.firstWhere((a) => a.id == assignmentId);

  @override
  Future<PickerAssignmentEntity> confirmAssignment(String assignmentId) =>
      _transition(assignmentId, AssignmentStatus.accepted);

  @override
  Future<PickerAssignmentEntity> arrivePickup(String assignmentId) =>
      _transition(assignmentId, AssignmentStatus.arrivedPickup);

  @override
  Future<AssignmentEvidenceEntity> uploadPickupProof({
    required String assignmentId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async =>
      const AssignmentEvidenceEntity(
        id: 'ev-p1',
        evidenceType: 'PICKUP_PROOF',
        originalFilename: 'pickup.jpg',
        url: '/api/v1/uploads/ev-p1',
      );

  @override
  Future<PickerAssignmentEntity> confirmPickup(
    String assignmentId, {
    String? notes,
  }) =>
      _transition(
        assignmentId,
        AssignmentStatus.pickedUp,
        donationStatus: DonationStatus.pickedUp,
      );

  @override
  Future<PickerAssignmentEntity> startTransit(
    String assignmentId, {
    String? notes,
  }) =>
      _transition(
        assignmentId,
        AssignmentStatus.inTransit,
        donationStatus: DonationStatus.inTransit,
      );

  @override
  Future<PickerAssignmentEntity> arriveDelivery(String assignmentId) =>
      _transition(
        assignmentId,
        AssignmentStatus.arrivedDelivery,
        donationStatus: DonationStatus.inTransit,
      );

  @override
  Future<AssignmentEvidenceEntity> uploadDeliveryProof({
    required String assignmentId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) async =>
      const AssignmentEvidenceEntity(
        id: 'ev-d1',
        evidenceType: 'DELIVERY_PROOF',
        originalFilename: 'delivery.jpg',
        url: '/api/v1/uploads/ev-d1',
      );

  @override
  Future<PickerAssignmentEntity> confirmDelivery(
    String assignmentId, {
    String? notes,
  }) =>
      _transition(
        assignmentId,
        AssignmentStatus.delivered,
        donationStatus: DonationStatus.delivered,
      );

  @override
  Future<PickerAssignmentEntity> failPickup(
    String assignmentId, {
    required String reason,
  }) =>
      _transition(
        assignmentId,
        AssignmentStatus.failed,
        donationStatus: DonationStatus.failedPickup,
      );

  Future<PickerAssignmentEntity> _transition(
    String id,
    AssignmentStatus status, {
    DonationStatus? donationStatus,
  }) async {
    final idx = _assignments.indexWhere((a) => a.id == id);
    final old = _assignments[idx];
    final next = PickerAssignmentEntity(
      id: old.id,
      donationId: old.donationId,
      donationCode: old.donationCode,
      status: status,
      donationStatus: donationStatus ?? old.donationStatus,
      donorName: old.donorName,
      donorMobile: old.donorMobile,
      pickupAddress: old.pickupAddress,
      ngoName: old.ngoName,
      ngoAddress: old.ngoAddress,
      pickupDate: old.pickupDate,
      pickupTimeSlot: old.pickupTimeSlot,
      items: old.items,
      evidenceFiles: old.evidenceFiles,
    );
    _assignments[idx] = next;
    return next;
  }
}

class _FakeAdminRemoteDataSource implements AdminRemoteDataSource {
  final List<PickerProfileEntity> _pickers = [
    const PickerProfileEntity(
      id: 'picker-p1',
      fullName: 'Ramesh Courier',
      mobile: '9876543211',
      addressLine: '10 Station Road',
      city: 'Jaipur',
      pincode: '302001',
      isAvailable: true,
      isActive: true,
      verificationStatus: NgoVerificationStatus.pending,
      isVerified: false,
    ),
  ];

  final List<AdminUnassignedDonationEntity> _unassigned = [
    const AdminUnassignedDonationEntity(
      id: 'don-unassigned-1',
      donationCode: 'ARP-2026-0601',
      donorName: 'Asha Sharma',
      ngoName: 'Hope Hands',
      pickupAddress: 'Jaipur 302015',
      pickupTimeSlot: '10:00 AM - 01:00 PM',
    ),
  ];

  final List<PickerAssignmentEntity> _assignments = [];

  @override
  Future<List<MyNgoProfileEntity>> getNgos({String? status}) async => const [];

  @override
  Future<MyNgoProfileEntity> verifyNgo({
    required String ngoId,
    required NgoVerificationStatus status,
    String? reason,
  }) =>
      throw UnimplementedError();

  @override
  Future<List<PickerProfileEntity>> getPickers({
    String? status,
    bool availableOnly = false,
  }) async {
    return _pickers.where((p) {
      if (status != null && status != 'ALL' && p.verificationStatus.apiValue != status) {
        return false;
      }
      if (availableOnly && (!p.isAvailable || !p.isActive)) return false;
      return true;
    }).toList();
  }

  @override
  Future<PickerProfileEntity> verifyPicker({
    required String pickerId,
    required NgoVerificationStatus status,
    String? reason,
  }) async {
    final idx = _pickers.indexWhere((p) => p.id == pickerId);
    final old = _pickers[idx];
    final updated = PickerProfileEntity(
      id: old.id,
      fullName: old.fullName,
      mobile: old.mobile,
      addressLine: old.addressLine,
      city: old.city,
      pincode: old.pincode,
      isAvailable: old.isAvailable,
      isActive: old.isActive,
      verificationStatus: status,
      isVerified: status == NgoVerificationStatus.verified,
    );
    _pickers[idx] = updated;
    return updated;
  }

  @override
  Future<List<AdminUnassignedDonationEntity>> getUnassignedDonations() async =>
      List.of(_unassigned);

  @override
  Future<List<PickerAssignmentEntity>> getAssignments({String? status}) async =>
      List.of(_assignments);

  @override
  Future<void> assignPicker({
    required String donationId,
    required String pickerId,
    String? notes,
  }) async {
    final don = _unassigned.firstWhere((d) => d.id == donationId);
    final picker = _pickers.firstWhere((p) => p.id == pickerId);
    _unassigned.removeWhere((d) => d.id == donationId);
    _assignments.add(
      PickerAssignmentEntity(
        id: 'assign-1',
        donationId: don.id,
        donationCode: don.donationCode,
        status: AssignmentStatus.assigned,
        donationStatus: DonationStatus.pickerAssigned,
        donorName: don.donorName,
        ngoName: don.ngoName,
        pickerName: picker.fullName,
        pickerId: picker.id,
        pickupDate: DateTime(2026, 12, 12),
        pickupTimeSlot: don.pickupTimeSlot,
      ),
    );
  }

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

class _FakeNgoRepoForReceipt implements NgoManagementRepository {
  final List<NgoIncomingDonationEntity> _donations = [
    NgoIncomingDonationEntity(
      id: 'don-del-1',
      donationCode: 'ARP-2026-0602',
      donorName: 'Asha Sharma',
      status: DonationStatus.delivered,
      pickupDate: DateTime(2026, 12, 12),
      pickupTimeSlot: '10:00 AM - 01:00 PM',
      items: const [
        NgoIncomingDonationItemEntity(
          itemName: 'Blankets',
          categoryName: 'Clothes',
          quantity: 3,
          unit: 'pieces',
          condition: 'GOOD',
        ),
      ],
    ),
  ];

  @override
  Future<MyNgoProfileEntity?> getMyNgo() async => const MyNgoProfileEntity(
        id: 'ngo-1',
        organizationName: 'Hope Hands',
        description: 'Community NGO',
        location: 'Jaipur',
        acceptedCategories: ['Clothes'],
        verificationStatus: NgoVerificationStatus.verified,
        isVerified: true,
        isActive: true,
      );

  @override
  Future<List<NgoIncomingDonationEntity>> getIncomingDonations({
    String? status,
  }) async {
    if (status == null) return List.of(_donations);
    return _donations.where((d) => d.status.apiValue == status).toList();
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
      status: DonationStatus.receiptConfirmed,
      pickupDate: old.pickupDate,
      pickupTimeSlot: old.pickupTimeSlot,
      items: old.items,
    );
    _donations[idx] = updated;
    return updated;
  }

  @override
  Future<NgoIncomingDonationEntity> acceptDonation(String donationId, {String? remarks}) =>
      throw UnimplementedError();
  @override
  Future<void> closeRequirement(String requirementId) => throw UnimplementedError();
  @override
  Future<NgoRequirementGroupEntity> createRequirement({required String title, String? description, required String categoryId, required String itemName, required int requiredQuantity, required String unit}) =>
      throw UnimplementedError();
  @override
  Future<List<NgoRequirementGroupEntity>> getMyRequirements() async => const [];
  @override
  Future<NgoDashboardStatsEntity> getDashboardStats() async =>
      const NgoDashboardStatsEntity();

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
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> rejectDonation(String donationId, {required String reason}) =>
      throw UnimplementedError();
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
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoDocumentEntity> uploadLogo({
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoDocumentEntity> uploadDocument({
    required String documentType,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) =>
      throw UnimplementedError();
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
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> assignPicker(
    String donationId, {
    required String pickerId,
    String? notes,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> getDonationDetails(String donationId) =>
      throw UnimplementedError();
  @override
  Future<List<NgoDistributionDonationEntity>> getDistributions() async => const [];
  @override
  Future<NgoEvidenceFileEntity> uploadDistributionProof({
    required String donationId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) =>
      throw UnimplementedError();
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
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> completeDonation(
    String donationId, {
    String? remarks,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoReportsEntity> getReports() async =>
      const NgoReportsEntity(organizationName: 'Hope Hands');
}

UserEntity _pickerUser() => const UserEntity(
      id: 'picker-user-1',
      fullName: 'Ramesh Picker',
      email: 'ramesh@arpiva.org',
      role: UserRole.picker,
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

UserEntity _ngoUser() => const UserEntity(
      id: 'ngo-user-1',
      fullName: 'Hope NGO',
      email: 'hope@arpiva.org',
      role: UserRole.ngo,
      active: true,
      emailVerified: true,
    );

void main() {
  testWidgets(
      'PICKER role routes to PickerDashboardScreen, registers profile, and navigates assignments',
      (tester) async {
    final pickerRepo = _FakePickerRepository();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider
              .overrideWithValue(_FakeAuthRepository(_pickerUser())),
          pickerRepositoryProvider.overrideWithValue(pickerRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.text('ARPIVA Picker Hub'), findsOneWidget);
    expect(find.text('Complete Picker Registration'), findsOneWidget);

    await tester.tap(find.text('Register as Picker'));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.widgetWithText(TextFormField, '10-digit mobile number'),
      '9876543210',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'House / street address'),
      '10 Station Road',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'e.g., Jaipur'),
      'Jaipur',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'e.g., 302001'),
      '302001',
    );
    await tester.drag(find.byType(SingleChildScrollView), const Offset(0, -350));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Submit Picker Profile'));
    await tester.pumpAndSettle();

    expect(find.text('Picker profile registered for verification.'),
        findsOneWidget);
  });

  testWidgets('Verified picker confirms assignment and pickup arrival',
      (tester) async {
    final pickerRepo = _FakePickerRepository(
      initialProfile: const PickerProfileEntity(
        id: 'picker-1',
        fullName: 'Ramesh Picker',
        mobile: '9876543210',
        addressLine: '10 Station Road',
        city: 'Jaipur',
        pincode: '302001',
        isAvailable: true,
        isActive: true,
        verificationStatus: NgoVerificationStatus.verified,
        isVerified: true,
        dashboard: PickerDashboardMetrics(newAssignments: 1, upcomingPickups: 1),
      ),
      initialAssignments: [
        PickerAssignmentEntity(
          id: 'assign-1',
          donationId: 'don-1',
          donationCode: 'ARP-2026-0600',
          status: AssignmentStatus.assigned,
          donationStatus: DonationStatus.pickerAssigned,
          donorName: 'Asha Sharma',
          donorMobile: '9876500000',
          pickupAddress: '12 Lake Road, Jaipur',
          ngoName: 'Hope Hands',
          ngoAddress: '45 NGO Marg, Jaipur',
          pickupDate: DateTime(2026, 12, 12),
          pickupTimeSlot: '10:00 AM - 01:00 PM',
          items: const [
            AssignmentItemEntity(
              itemName: 'Sweaters',
              categoryName: 'Clothes',
              quantity: 3,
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
              .overrideWithValue(_FakeAuthRepository(_pickerUser())),
          pickerRepositoryProvider.overrideWithValue(pickerRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.text('Ramesh Picker'), findsOneWidget);

    await tester.drag(find.byType(ListView), const Offset(0, -350));
    await tester.pumpAndSettle();
    await tester.tap(find.text('View Assigned Pickups'));
    await tester.pumpAndSettle();
    expect(find.text('ARP-2026-0600'), findsOneWidget);

    await tester.tap(find.text('ARP-2026-0600'));
    await tester.pumpAndSettle();

    await tester.drag(find.byType(ListView), const Offset(0, -350));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Confirm Assignment'));
    await tester.pumpAndSettle();
    expect(find.text('Assignment confirmed.'), findsOneWidget);

    await tester.tap(find.text('Arrived at Pickup Address'));
    await tester.pumpAndSettle();
    expect(find.text('Arrival at pickup location recorded.'), findsOneWidget);
  });

  testWidgets('Admin verifies picker and assigns pickup in Admin console',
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
    await tester.tap(find.text('Pickers'));
    await tester.pumpAndSettle();
    expect(find.text('Ramesh Courier'), findsOneWidget);

    await tester.tap(find.text('Approve'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.widgetWithText(FilledButton, 'Approve'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('No pickers in this queue'), findsOneWidget);

    await tester.tap(find.text('Pickups'));
    await tester.pumpAndSettle();
    expect(find.textContaining('ARP-2026-0601'), findsOneWidget);

    await tester.tap(find.text('Assign Picker'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Ramesh Courier'));
    await tester.pumpAndSettle();

    expect(find.text('Assigned Ramesh Courier to ARP-2026-0601.'), findsOneWidget);
  });

  testWidgets('NGO confirms independent receipt on Delivered donation',
      (tester) async {
    final ngoRepo = _FakeNgoRepoForReceipt();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider
              .overrideWithValue(_FakeAuthRepository(_ngoUser())),
          ngoManagementRepositoryProvider.overrideWithValue(ngoRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));
    await tester.tap(find.text('Incoming Donations'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Delivered'));
    await tester.pumpAndSettle();
    expect(find.text('ARP-2026-0602'), findsOneWidget);

    await tester.tap(find.text('Confirm NGO Receipt'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.widgetWithText(FilledButton, 'Confirm Receipt'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Receipt confirmed for ARP-2026-0602.'), findsOneWidget);
  });

  testWidgets(
      'Stage 3 Picker Portal Shell keeps sidebar mounted across Profile, Active Deliveries, Proofs, History, and Settings',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    final pickerRepo = _FakePickerRepository(
      initialProfile: const PickerProfileEntity(
        id: 'picker-1',
        fullName: 'Ramesh Picker',
        mobile: '9876543210',
        addressLine: '10 Station Road',
        city: 'Jaipur',
        pincode: '302001',
        isAvailable: true,
        isActive: true,
        verificationStatus: NgoVerificationStatus.verified,
        isVerified: true,
        dashboard: PickerDashboardMetrics(newAssignments: 1, upcomingPickups: 1),
      ),
      initialAssignments: [
        PickerAssignmentEntity(
          id: 'assign-1',
          donationId: 'don-1',
          donationCode: 'ARP-2026-0600',
          status: AssignmentStatus.inTransit,
          donationStatus: DonationStatus.inTransit,
          donorName: 'Asha Sharma',
          donorMobile: '9876500000',
          pickupAddress: '12 Lake Road, Jaipur',
          ngoName: 'Hope Hands',
          ngoAddress: '45 NGO Marg, Jaipur',
          pickupDate: DateTime(2026, 12, 12),
          pickupTimeSlot: '10:00 AM - 01:00 PM',
          items: const [
            AssignmentItemEntity(
              itemName: 'Sweaters',
              categoryName: 'Clothes',
              quantity: 3,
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
              .overrideWithValue(_FakeAuthRepository(_pickerUser())),
          pickerRepositoryProvider.overrideWithValue(pickerRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.text('Picker Workspace'), findsOneWidget);

    await tester.tap(find.widgetWithText(ListTile, 'My Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Submitted Identity Documents'), findsOneWidget);

    await tester.tap(find.widgetWithText(ListTile, 'Active Deliveries'));
    await tester.pumpAndSettle();
    expect(find.text('ARP-2026-0600'), findsOneWidget);

    await tester.tap(find.widgetWithText(ListTile, 'Pickup & Delivery Proof'));
    await tester.pumpAndSettle();
    expect(find.text('No Proofs Uploaded Yet'), findsOneWidget);

    await tester.tap(find.widgetWithText(ListTile, 'History'));
    await tester.pumpAndSettle();
    expect(find.text('No Completed Pickups Yet'), findsOneWidget);

    await tester.tap(find.widgetWithText(ListTile, 'Settings'));
    await tester.pumpAndSettle();
    expect(find.text('Available for Assignments'), findsOneWidget);
  });
}
