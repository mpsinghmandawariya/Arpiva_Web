import 'package:arpiva/app/app.dart';
import 'package:arpiva/core/theme/app_theme.dart';
import 'package:arpiva/features/authentication/domain/entities/user.dart';
import 'package:arpiva/features/authentication/domain/repositories/auth_repository.dart';
import 'package:arpiva/features/authentication/presentation/providers/auth_provider.dart';
import 'package:arpiva/features/explore/data/fixtures/explore_dev_fixtures.dart';
import 'package:arpiva/features/explore/domain/entities/explore_entities.dart';
import 'package:arpiva/features/explore/domain/repositories/explore_repository.dart';
import 'package:arpiva/features/explore/presentation/providers/explore_provider.dart';
import 'package:arpiva/features/history/domain/entities/donation_record_entity.dart';
import 'package:arpiva/features/history/domain/repositories/history_repository.dart';
import 'package:arpiva/features/history/presentation/providers/history_provider.dart';
import 'package:arpiva/features/history/presentation/screens/history_screen.dart';
import 'package:arpiva/features/ngo_discovery/data/fixtures/ngo_dev_fixtures.dart';
import 'package:arpiva/features/ngo_discovery/domain/entities/ngo_entity.dart';
import 'package:arpiva/features/ngo_discovery/domain/repositories/ngo_discovery_repository.dart';
import 'package:arpiva/features/ngo_discovery/presentation/providers/ngo_discovery_provider.dart';
import 'package:arpiva/features/ngo_discovery/presentation/screens/ngo_list_screen.dart';
import 'package:arpiva/features/profile/presentation/screens/edit_profile_screen.dart';
import 'package:arpiva/features/profile/presentation/screens/profile_screen.dart';
import 'package:arpiva/shared/enums/donation_status.dart';
import 'package:arpiva/shared/enums/user_role.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _TestAuthRepository implements AuthRepository {
  _TestAuthRepository(this._user);

  UserEntity? _user;
  bool loggedOut = false;
  String? lastUpdatedCity;

  @override
  Future<UserEntity> getCurrentUser() async => _user!;

  @override
  Future<AuthSessionEntity> login({
    required String identifier,
    required String password,
  }) async {
    return AuthSessionEntity(
      user: _user!,
      accessToken: 'a',
      refreshToken: 'r',
    );
  }

  @override
  Future<void> logout() async {
    loggedOut = true;
    _user = null;
  }

  @override
  Future<AuthSessionEntity> register({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  }) {
    throw UnimplementedError();
  }

  @override
  Future<ForgotPasswordResultEntity> requestPasswordReset({
    required String identifier,
  }) {
    throw UnimplementedError();
  }

  @override
  Future<void> resetPassword({
    required String token,
    required String newPassword,
  }) {
    throw UnimplementedError();
  }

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
  }) async {
    lastUpdatedCity = city;
    _user = UserEntity(
      id: _user!.id,
      fullName: fullName ?? _user!.fullName,
      email: _user!.email,
      mobile: mobile ?? _user!.mobile,
      role: _user!.role,
      active: _user!.active,
      emailVerified: _user!.emailVerified,
      profile: UserProfileEntity(
        city: city ?? _user!.profile?.city,
        village: village ?? _user!.profile?.village,
        pincode: pincode ?? _user!.profile?.pincode,
        bloodGroup: bloodGroup ?? _user!.profile?.bloodGroup,
        language: language ?? _user!.profile?.language ?? 'English',
        about: about ?? _user!.profile?.about,
      ),
    );
    return _user!;
  }
}

class _TestNgoRepository implements NgoDiscoveryRepository {
  _TestNgoRepository({this.returnEmpty = false});

  final bool returnEmpty;

  @override
  Future<NgoEntity> getNgoDetails(
    String id, {
    bool useDevelopmentFixtures = false,
  }) async {
    return NgoDevFixtures.sampleNgos.firstWhere((n) => n.id == id);
  }

  @override
  Future<NgoDiscoveryResult> getNgos({
    String? query,
    String? category,
    bool verifiedOnly = false,
    bool useDevelopmentFixtures = false,
  }) async {
    if (returnEmpty) {
      return const NgoDiscoveryResult(ngos: [], isDevelopmentFixture: false);
    }
    final q = (query ?? '').trim().toLowerCase();
    final filtered = NgoDevFixtures.sampleNgos.where((ngo) {
      if (verifiedOnly && !ngo.isVerified) return false;
      if (category != null &&
          category != 'All' &&
          !ngo.acceptedCategories
              .any((c) => c.toLowerCase() == category.toLowerCase())) {
        return false;
      }
      if (q.isEmpty) return true;
      return ngo.name.toLowerCase().contains(q) ||
          ngo.location.toLowerCase().contains(q);
    }).toList();

    return NgoDiscoveryResult(ngos: filtered, isDevelopmentFixture: false);
  }
}

class _TestExploreRepository implements ExploreRepository {
  _TestExploreRepository(this._ngoRepository);

  final NgoDiscoveryRepository _ngoRepository;

  @override
  Future<ExploreFeedResult> getExploreFeed({
    String? query,
    String? category,
    bool useDevelopmentFixtures = false,
  }) async {
    final ngoResult = await _ngoRepository.getNgos(
      query: query,
      category: category,
    );
    final q = (query ?? '').trim().toLowerCase();
    final opportunities = ExploreDevFixtures.opportunities.where((item) {
      if (category != null &&
          category != 'All' &&
          item.category.toLowerCase() != category.toLowerCase()) {
        return false;
      }
      if (q.isEmpty) return true;
      return item.title.toLowerCase().contains(q) ||
          item.category.toLowerCase().contains(q) ||
          item.ngoName.toLowerCase().contains(q);
    }).toList();

    return ExploreFeedResult(
      categories: ExploreDevFixtures.categories,
      ngos: ngoResult.ngos,
      opportunities: opportunities,
      isDevelopmentFixture: false,
    );
  }
}

class _TestHistoryRepository implements HistoryRepository {
  _TestHistoryRepository(this.records);

  final List<DonationRecordEntity> records;

  @override
  Future<DonationRecordEntity> getDonationDetails(String id) async {
    return records.firstWhere((r) => r.id == id);
  }

  @override
  Future<List<DonationRecordEntity>> getDonations() async => records;
}

UserEntity _sampleDonor() => const UserEntity(
      id: 'donor-1',
      fullName: 'Asha Sharma',
      email: 'asha@example.com',
      mobile: '9876543210',
      role: UserRole.donor,
      active: true,
      emailVerified: true,
      profile: UserProfileEntity(
        city: 'Jaipur',
        pincode: '302001',
        language: 'English',
      ),
    );

void main() {
  testWidgets(
      'Bottom nav switches all 4 tabs, Explore filters/searches, NGO details open, Profile edits & logs out',
      (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    final authRepo = _TestAuthRepository(_sampleDonor());
    final ngoRepo = _TestNgoRepository();
    final exploreRepo = _TestExploreRepository(ngoRepo);
    final historyRepo = _TestHistoryRepository([
      DonationRecordEntity(
        id: 'don-1',
        donationCode: 'DON-1001',
        itemName: 'School Notebooks',
        submittedAt: DateTime(2026, 12, 8),
        status: DonationStatus.pending,
        ngoName: 'Seva Vidya Foundation',
        quantityLabel: '10 notebooks',
      ),
    ]);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(authRepo),
          ngoDiscoveryRepositoryProvider.overrideWithValue(ngoRepo),
          exploreRepositoryProvider.overrideWithValue(exploreRepo),
          historyRepositoryProvider.overrideWithValue(historyRepo),
        ],
        child: const ArpivaApp(),
      ),
    );

    // Wait past SplashScreen initial delay + session restore
    await tester.pump(const Duration(milliseconds: 700));
    await tester.pumpAndSettle();

    // 1. Explore screen loaded
    expect(find.text('Make a difference today.'), findsOneWidget);
    expect(find.text('Seva Vidya Foundation'), findsWidgets);

    // Search filters results and empty search shows empty state
    await tester.enterText(find.byType(TextField).first, 'nonexistent-xyz');
    await tester.pumpAndSettle();
    expect(find.text('No matching results'), findsOneWidget);

    await tester.tap(find.text('Reset Search'));
    await tester.pumpAndSettle();
    expect(find.text('Seva Vidya Foundation'), findsWidgets);

    // Category filter works
    await tester.tap(find.text('Food').first);
    await tester.pumpAndSettle();
    expect(find.text('Asha Annapurna Trust'), findsWidgets);

    await tester.tap(find.text('All').first);
    await tester.pumpAndSettle();

    // Open NGO details from Explore
    await tester.tap(find.text('Seva Vidya Foundation').first);
    await tester.pumpAndSettle();
    expect(find.text('NGO Details'), findsOneWidget);
    expect(find.text('Verified NGO'), findsOneWidget);

    await tester.pageBack();
    await tester.pumpAndSettle();

    // 2. Donate tab
    await tester.tap(find.widgetWithText(NavigationDestination, 'Donate'));
    await tester.pumpAndSettle();
    expect(find.text('Donate Items'), findsOneWidget);
    expect(find.text('Money Donation'), findsOneWidget);
    expect(find.text('UPI QR'), findsOneWidget);

    // 3. History tab
    await tester.tap(find.widgetWithText(NavigationDestination, 'History'));
    await tester.pumpAndSettle();
    expect(find.text('School Notebooks'), findsOneWidget);
    expect(find.text('Pending Acceptance'), findsOneWidget);

    // 4. Profile tab -> edit profile -> logout
    await tester.tap(find.widgetWithText(NavigationDestination, 'Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Asha Sharma'), findsWidgets);
    expect(find.text('Jaipur'), findsOneWidget);

    final profileScrollable = find.descendant(
      of: find.byType(ProfileScreen),
      matching: find.byType(Scrollable),
    );

    await tester.scrollUntilVisible(
      find.text('Edit Profile'),
      200,
      scrollable: profileScrollable,
    );
    await tester.tap(find.text('Edit Profile'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField).at(3), 'Udaipur');
    await tester.ensureVisible(find.text('Save Profile'));
    await tester.tap(find.text('Save Profile'));
    await tester.pumpAndSettle();

    expect(authRepo.lastUpdatedCity, 'Udaipur');
    expect(find.byType(EditProfileScreen), findsNothing);
    expect(find.byType(ProfileScreen), findsOneWidget);
    expect(find.text('Udaipur'), findsOneWidget);

    await tester.pumpAndSettle(const Duration(seconds: 5));
    await tester.tap(find.text('Logout'));
    await tester.pumpAndSettle();

    await tester.tap(find.widgetWithText(FilledButton, 'Logout'));
    await tester.pumpAndSettle();

    expect(authRepo.loggedOut, isTrue);
    expect(find.text('Welcome back'), findsOneWidget);
  });

  testWidgets('Unverified NGO does not display verified badge and empty NGO shows EmptyState',
      (tester) async {
    final ngoRepo = _TestNgoRepository();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          ngoDiscoveryRepositoryProvider.overrideWithValue(ngoRepo),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const NgoListScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // 2 verified NGOs, 1 unverified NGO in fixtures -> exactly 2 verified icons
    expect(find.text('Navoday Community Collective'), findsOneWidget);
    expect(find.byIcon(Icons.verified_rounded), findsNWidgets(2));

    // Empty NGO list state
    final emptyNgoRepo = _TestNgoRepository(returnEmpty: true);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          ngoDiscoveryRepositoryProvider.overrideWithValue(emptyNgoRepo),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const NgoListScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('No NGOs Found'), findsOneWidget);
  });

  testWidgets('HistoryScreen shows empty state when donor has no donations', (tester) async {
    final emptyHistoryRepo = _TestHistoryRepository(const []);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          historyRepositoryProvider.overrideWithValue(emptyHistoryRepo),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const HistoryScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('No Pending Donations'), findsOneWidget);
    expect(find.text('Start Donating'), findsOneWidget);
  });
}
