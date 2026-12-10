import 'dart:typed_data';

import 'package:arpiva/app/app.dart';
import 'package:arpiva/features/authentication/domain/entities/user.dart';
import 'package:arpiva/features/authentication/domain/repositories/auth_repository.dart';
import 'package:arpiva/features/authentication/presentation/providers/auth_provider.dart';
import 'package:arpiva/features/donation/domain/entities/donation_draft.dart';
import 'package:arpiva/features/donation/domain/repositories/donation_repository.dart';
import 'package:arpiva/features/donation/presentation/providers/donation_flow_provider.dart';
import 'package:arpiva/features/explore/data/fixtures/explore_dev_fixtures.dart';
import 'package:arpiva/features/explore/domain/entities/explore_entities.dart';
import 'package:arpiva/features/explore/domain/repositories/explore_repository.dart';
import 'package:arpiva/features/explore/presentation/providers/explore_provider.dart';
import 'package:arpiva/features/history/domain/entities/donation_record_entity.dart';
import 'package:arpiva/features/history/domain/repositories/history_repository.dart';
import 'package:arpiva/features/history/presentation/providers/history_provider.dart';
import 'package:arpiva/features/ngo_discovery/data/fixtures/ngo_dev_fixtures.dart';
import 'package:arpiva/features/ngo_discovery/domain/entities/ngo_entity.dart';
import 'package:arpiva/features/ngo_discovery/domain/repositories/ngo_discovery_repository.dart';
import 'package:arpiva/features/ngo_discovery/presentation/providers/ngo_discovery_provider.dart';
import 'package:arpiva/shared/enums/donation_status.dart';
import 'package:arpiva/shared/enums/user_role.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeAuthRepo implements AuthRepository {
  @override
  Future<UserEntity> getCurrentUser() async => _donor();

  @override
  Future<AuthSessionEntity> login({
    required String identifier,
    required String password,
  }) async =>
      AuthSessionEntity(user: _donor(), accessToken: 'a', refreshToken: 'r');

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
  Future<UserEntity?> restoreSession() async => _donor();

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
      _donor();

  static UserEntity _donor() => const UserEntity(
        id: 'donor-1',
        fullName: 'Asha Sharma',
        email: 'asha@example.com',
        role: UserRole.donor,
        active: true,
        emailVerified: true,
      );
}

class _FakeNgoRepo implements NgoDiscoveryRepository {
  @override
  Future<NgoEntity> getNgoDetails(
    String id, {
    bool useDevelopmentFixtures = false,
  }) async =>
      NgoDevFixtures.sampleNgos.firstWhere((n) => n.id == id);

  @override
  Future<NgoDiscoveryResult> getNgos({
    String? query,
    String? category,
    bool verifiedOnly = false,
    bool useDevelopmentFixtures = false,
  }) async =>
      NgoDiscoveryResult(
        ngos: verifiedOnly
            ? NgoDevFixtures.sampleNgos.where((n) => n.isVerified).toList()
            : NgoDevFixtures.sampleNgos,
        isDevelopmentFixture: false,
      );
}

class _FakeExploreRepo implements ExploreRepository {
  @override
  Future<ExploreFeedResult> getExploreFeed({
    String? query,
    String? category,
    bool useDevelopmentFixtures = false,
  }) async =>
      ExploreFeedResult(
        categories: ExploreDevFixtures.categories,
        ngos: NgoDevFixtures.sampleNgos,
        opportunities: const [],
        isDevelopmentFixture: false,
      );
}

class _FakeDonationAndHistoryRepo
    implements DonationRepository, HistoryRepository {
  final List<SavedAddressEntity> addresses = [
    const SavedAddressEntity(
      id: 'addr-1',
      addressLine: '12 MG Road',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      contactNumber: '9876543210',
      isDefault: true,
    ),
  ];

  final List<DonationRecordEntity> history = [];
  int createCalls = 0;

  @override
  Future<void> cancelDonation(String id) async {
    final idx = history.indexWhere((h) => h.id == id);
    if (idx != -1) {
      final old = history[idx];
      history[idx] = DonationRecordEntity(
        id: old.id,
        donationCode: old.donationCode,
        itemName: old.itemName,
        submittedAt: old.submittedAt,
        status: DonationStatus.cancelled,
        ngoName: old.ngoName,
      );
    }
  }

  @override
  Future<SavedAddressEntity> createAddress({
    required String addressLine,
    String? landmark,
    required String city,
    required String state,
    required String pincode,
    String? contactNumber,
    bool isDefault = false,
  }) async {
    final created = SavedAddressEntity(
      id: 'addr-${addresses.length + 1}',
      addressLine: addressLine,
      landmark: landmark,
      city: city,
      state: state,
      pincode: pincode,
      contactNumber: contactNumber,
      isDefault: isDefault,
    );
    addresses.add(created);
    return created;
  }

  @override
  Future<CreatedDonationEntity> createDonation(DonationDraftState draft) async {
    createCalls++;
    final code = 'ARP-20261209-000${createCalls}A';
    final created = CreatedDonationEntity(
      id: 'don-$createCalls',
      donationCode: code,
      status: DonationStatus.pending,
      ngoName: draft.selectedNgo!.name,
      pickupDate: draft.pickupDate!,
      pickupTimeSlot: draft.pickupTimeSlot!,
      itemsCount: draft.items.length,
    );
    history.insert(
      0,
      DonationRecordEntity(
        id: created.id,
        donationCode: created.donationCode,
        itemName:
            '${draft.items.first.itemName} (+${draft.items.length - 1} more)',
        submittedAt: DateTime(2026, 12, 9),
        status: DonationStatus.pending,
        ngoName: created.ngoName,
        evidenceCount: draft.uploadedPhotos.length,
      ),
    );
    return created;
  }

  @override
  Future<List<SavedAddressEntity>> getAddresses() async => addresses;

  @override
  Future<List<CategoryEntity>> getCategories() async =>
      ExploreDevFixtures.categories;

  @override
  Future<UploadedEvidenceEntity> uploadItemPhoto({
    required String filePath,
    Uint8List? bytes,
    String? filename,
    void Function(double progress)? onProgress,
  }) async {
    onProgress?.call(0.5);
    onProgress?.call(1.0);
    return UploadedEvidenceEntity(
      id: 'ev-1',
      originalFilename: 'books.jpg',
      mimeType: 'image/jpeg',
      fileSize: 20480,
      url: '/api/v1/uploads/ev-1',
      localPath: filePath,
    );
  }

  @override
  Future<DonationRecordEntity> getDonationDetails(String id) async =>
      history.firstWhere((h) => h.id == id);

  @override
  Future<List<DonationRecordEntity>> getDonations() async => history;
}

void main() {
  test('DonationFlowNotifier rejects unverified NGO and tracks uploaded photo',
      () async {
    final repo = _FakeDonationAndHistoryRepo();
    final container = ProviderContainer(
      overrides: [
        donationRepositoryProvider.overrideWithValue(repo),
      ],
    );
    addTearDown(container.dispose);

    final notifier = container.read(donationFlowProvider.notifier);

    // Reject unverified NGO
    final unverified =
        NgoDevFixtures.sampleNgos.firstWhere((n) => !n.isVerified);
    notifier.selectNgo(unverified);
    expect(container.read(donationFlowProvider).selectedNgo, isNull);
    expect(container.read(donationFlowProvider).errorMessage, isNotNull);

    // Upload & remove photo
    final uploaded = await notifier.uploadPhoto('/tmp/books.jpg');
    expect(uploaded, isTrue);
    expect(container.read(donationFlowProvider).uploadedPhotos, hasLength(1));

    notifier.removePhoto('ev-1');
    expect(container.read(donationFlowProvider).uploadedPhotos, isEmpty);
  });

  testWidgets(
      'Complete multi-step donation flow creates PENDING multi-item donation and shows it in History',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    final repo = _FakeDonationAndHistoryRepo();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(_FakeAuthRepo()),
          ngoDiscoveryRepositoryProvider.overrideWithValue(_FakeNgoRepo()),
          exploreRepositoryProvider.overrideWithValue(_FakeExploreRepo()),
          donationRepositoryProvider.overrideWithValue(repo),
          historyRepositoryProvider.overrideWithValue(repo),
        ],
        child: const ArpivaApp(),
      ),
    );

    await tester.pump(const Duration(milliseconds: 700));
    await tester.pumpAndSettle();

    // Open Donate tab -> Donate Items
    await tester.tap(find.widgetWithText(NavigationDestination, 'Donate'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Donate Items'));
    await tester.pumpAndSettle();

    // Step 1: Category Selection
    expect(find.text('Select a category'), findsOneWidget);
    await tester.tap(find.text('Books').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continue to Item Details'));
    await tester.pumpAndSettle();

    // Step 2: Add two items
    await tester.enterText(find.byType(TextFormField).at(0), 'Story Books');
    await tester.enterText(find.byType(TextFormField).at(1), '5');
    await tester.ensureVisible(find.text('Add Item to Donation'));
    await tester.tap(find.text('Add Item to Donation'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField).at(0), 'Notebooks');
    await tester.enterText(find.byType(TextFormField).at(1), '10');
    await tester.ensureVisible(find.text('Add Item to Donation'));
    await tester.tap(find.text('Add Item to Donation'));
    await tester.pumpAndSettle();

    expect(find.text('Added Items (2)'), findsOneWidget);
    await tester.tap(find.text('Continue to Photos (2 items)'));
    await tester.pumpAndSettle();

    // Step 3: Photos -> Continue to Pickup Address
    await tester.tap(find.text('Skip / Continue without Photos'));
    await tester.pumpAndSettle();

    // Step 4: Address Selection
    expect(find.textContaining('12 MG Road'), findsOneWidget);
    await tester.tap(find.textContaining('12 MG Road'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continue to NGO Selection'));
    await tester.pumpAndSettle();

    // Step 5: Eligible Verified NGO Selection
    expect(find.text('Seva Vidya Foundation'), findsOneWidget);
    expect(find.text('Navoday Community Collective'), findsNothing);
    await tester.tap(find.text('Seva Vidya Foundation'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continue to Pickup Schedule'));
    await tester.pumpAndSettle();

    // Step 6: Pickup Schedule -> Review
    await tester.tap(find.text('Review Donation'));
    await tester.pumpAndSettle();

    // Step 7: Review -> Submit
    expect(find.text('Items (2)'), findsOneWidget);
    expect(find.text('Story Books'), findsOneWidget);
    expect(find.text('Notebooks'), findsOneWidget);
    await tester.tap(find.text('Submit Donation'));
    await tester.pumpAndSettle();

    // Step 8: Success Screen -> View in History
    expect(find.text('ARP-20261209-0001A'), findsOneWidget);
    expect(find.text('Pending Acceptance'), findsOneWidget);

    await tester.tap(find.text('View in History'));
    await tester.pumpAndSettle();

    expect(find.text('Ref: ARP-20261209-0001A'), findsOneWidget);
    expect(repo.createCalls, 1);
  });
}
