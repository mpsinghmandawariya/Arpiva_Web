import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/donor_shell_screen.dart';
import '../../features/admin/presentation/screens/admin_ngo_verification_screen.dart';
import '../../features/authentication/presentation/providers/auth_provider.dart';
import '../../features/authentication/presentation/screens/forgot_password_screen.dart';
import '../../features/authentication/presentation/screens/login_screen.dart';
import '../../features/authentication/presentation/screens/otp_verification_screen.dart';
import '../../features/authentication/presentation/screens/register_screen.dart';
import '../../features/authentication/presentation/screens/reset_password_screen.dart';
import '../../features/authentication/presentation/screens/splash_screen.dart';
import '../../features/donation/presentation/screens/add_item_screen.dart';
import '../../features/donation/presentation/screens/address_selection_screen.dart';
import '../../features/donation/presentation/screens/category_selection_screen.dart';
import '../../features/donation/presentation/screens/donate_landing_screen.dart';
import '../../features/donation/presentation/screens/donation_review_screen.dart';
import '../../features/donation/presentation/screens/donation_success_screen.dart';
import '../../features/donation/presentation/screens/image_upload_screen.dart';
import '../../features/donation/presentation/screens/money_donation_screen.dart';
import '../../features/donation/presentation/screens/ngo_selection_screen.dart';
import '../../features/donation/presentation/screens/pickup_schedule_screen.dart';
import '../../features/explore/presentation/screens/explore_screen.dart';
import '../../features/history/presentation/screens/donation_details_screen.dart';
import '../../features/history/presentation/screens/history_screen.dart';
import '../../features/ngo/presentation/screens/ngo_dashboard_screen.dart';
import '../../features/ngo/presentation/screens/ngo_distribution_management_screen.dart';
import '../../features/ngo/presentation/screens/ngo_donation_detail_screen.dart';
import '../../features/ngo/presentation/screens/ngo_incoming_donations_screen.dart';
import '../../features/ngo/presentation/screens/ngo_pickers_screen.dart';
import '../../features/ngo/presentation/screens/ngo_pickup_management_screen.dart';
import '../../features/ngo/presentation/screens/ngo_profile_screen.dart';
import '../../features/ngo/presentation/screens/ngo_received_donations_screen.dart';
import '../../features/ngo/presentation/screens/ngo_registration_screen.dart';
import '../../features/ngo/presentation/screens/ngo_requirements_screen.dart';
import '../../features/ngo/presentation/screens/ngo_subpages_screen.dart';
import '../../features/ngo/presentation/widgets/ngo_portal_shell.dart';
import '../../features/ngo_discovery/presentation/screens/ngo_details_screen.dart';
import '../../features/ngo_discovery/presentation/screens/ngo_list_screen.dart';
import '../../features/picker/presentation/screens/picker_assignment_detail_screen.dart';
import '../../features/picker/presentation/screens/picker_assignments_screen.dart';
import '../../features/picker/presentation/screens/picker_dashboard_screen.dart';
import '../../features/picker/presentation/screens/picker_registration_screen.dart';
import '../../features/picker/presentation/screens/picker_subpages_screen.dart';
import '../../features/picker/presentation/widgets/picker_portal_shell.dart';
import '../../features/profile/presentation/screens/account_settings_screen.dart';
import '../../features/profile/presentation/screens/edit_profile_screen.dart';
import '../../features/profile/presentation/screens/privacy_info_screen.dart';
import '../../features/profile/presentation/screens/profile_screen.dart';
import '../../shared/enums/user_role.dart';

/// Centralized named route paths aligned with ARPIVA's donor navigation sketches.
abstract final class AppRoutes {
  static const String splash = '/';
  static const String login = '/login';
  static const String register = '/register';
  static const String forgotPassword = '/forgot-password';
  static const String otpVerification = '/otp-verification';
  static const String resetPassword = '/reset-password';

  // Primary Bottom Navigation Tabs
  static const String explore = '/explore';
  static const String donate = '/donate';
  static const String history = '/history';
  static const String profile = '/profile';

  // Nested Discovery, History & Profile Routes
  static const String ngos = '/ngos';
  static String ngoDetailsPath(String id) => '/ngos/$id';
  static String donationDetailsPath(String id) => '/history/details/$id';
  static const String editProfile = '/profile/edit';
  static const String accountSettings = '/profile/settings';
  static const String privacyInfo = '/profile/privacy';

  // Phase 4 Multi-Step Donation Wizard
  static const String categorySelection = '/donate/category';
  static const String addItem = '/donate/items';
  static const String imageUpload = '/donate/photos';
  static const String addressSelection = '/donate/address';
  static const String ngoSelection = '/donate/ngo';
  static const String pickupSchedule = '/donate/schedule';
  static const String donationReview = '/donate/review';
  static const String donationSuccess = '/donate/success';
  static const String moneyDonation = '/donate/money';

  // Phase 5 + Stage 2 NGO & Admin Routes
  static const String ngoDashboard = '/ngo/dashboard';
  static const String ngoProfile = '/ngo/profile';
  static const String ngoRegister = '/ngo/register';
  static const String ngoRequirements = '/ngo/requirements';
  static const String ngoDonations = '/ngo/donations';
  static String ngoDonationDetailPath(String id) => '/ngo/donations/$id';
  static const String ngoPickups = '/ngo/pickups';
  static const String ngoReceived = '/ngo/received';
  static const String ngoDistribution = '/ngo/distribution';
  static const String ngoPickers = '/ngo/pickers';
  static const String ngoMoney = '/ngo/money';
  static const String ngoReports = '/ngo/reports';
  static const String ngoNotifications = '/ngo/notifications';
  static const String ngoSettings = '/ngo/settings';
  static const String adminDashboard = '/admin';

  // Phase 6 + Stage 3 Picker Routes
  static const String pickerDashboard = '/picker/dashboard';
  static const String pickerProfile = '/picker/profile';
  static const String pickerRegister = '/picker/register';
  static const String pickerAssignments = '/picker/assignments';
  static String pickerAssignmentDetailsPath(String id) =>
      '/picker/assignments/$id';
  static const String pickerDeliveries = '/picker/deliveries';
  static const String pickerProofs = '/picker/proofs';
  static const String pickerHistory = '/picker/history';
  static const String pickerSettings = '/picker/settings';
}

String _homeRouteForRole(UserRole? role) {
  switch (role) {
    case UserRole.ngo:
      return AppRoutes.ngoDashboard;
    case UserRole.picker:
      return AppRoutes.pickerDashboard;
    case UserRole.admin:
      return AppRoutes.adminDashboard;
    case UserRole.donor:
    case null:
      return AppRoutes.explore;
  }
}

class _RouterRefreshNotifier extends ChangeNotifier {
  _RouterRefreshNotifier(Ref ref) {
    ref.listen<AuthState>(authProvider, (previous, next) {
      if (previous?.status != next.status ||
          previous?.user?.role != next.user?.role) {
        notifyListeners();
      }
    });
  }
}

final _routerRefreshProvider = Provider<_RouterRefreshNotifier>((ref) {
  final notifier = _RouterRefreshNotifier(ref);
  ref.onDispose(notifier.dispose);
  return notifier;
});

class _ShellCanPopObserver extends NavigatorObserver {
  final ValueNotifier<bool> canPop = ValueNotifier<bool>(false);

  void _sync() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final next = navigator?.canPop() ?? false;
      if (canPop.value != next) {
        canPop.value = next;
      }
    });
  }

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) => _sync();

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) => _sync();

  @override
  void didRemove(Route<dynamic> route, Route<dynamic>? previousRoute) => _sync();

  @override
  void didReplace({Route<dynamic>? newRoute, Route<dynamic>? oldRoute}) => _sync();
}

final appRouterProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = ref.watch(_routerRefreshProvider);
  final ngoShellNavKey = GlobalKey<NavigatorState>();
  final pickerShellNavKey = GlobalKey<NavigatorState>();
  final ngoCanPopObserver = _ShellCanPopObserver();
  final pickerCanPopObserver = _ShellCanPopObserver();
  ref.onDispose(() {
    ngoCanPopObserver.canPop.dispose();
    pickerCanPopObserver.canPop.dispose();
  });

  return GoRouter(
    initialLocation: AppRoutes.splash,
    refreshListenable: refreshNotifier,
    redirect: (context, state) {
      final authState = ref.read(authProvider);
      final location = state.matchedLocation;

      const publicAuthRoutes = {
        AppRoutes.login,
        AppRoutes.register,
        AppRoutes.forgotPassword,
        AppRoutes.otpVerification,
        AppRoutes.resetPassword,
      };

      if (authState.status == AuthStatus.initial) {
        return location == AppRoutes.splash ? null : AppRoutes.splash;
      }

      if (authState.status == AuthStatus.unauthenticated) {
        if (publicAuthRoutes.contains(location)) {
          return null;
        }
        return AppRoutes.login;
      }

      // Authenticated: prevent returning to splash/login and enforce role routes.
      final role = authState.user?.role;
      final home = _homeRouteForRole(role);

      if (location == AppRoutes.splash || publicAuthRoutes.contains(location)) {
        return home;
      }

      if (location.startsWith('/ngo/') && role != UserRole.ngo) {
        return home;
      }

      if (location.startsWith('/picker/') && role != UserRole.picker) {
        return home;
      }

      if (location == AppRoutes.adminDashboard && role != UserRole.admin) {
        return home;
      }

      if (role == UserRole.ngo && !location.startsWith('/ngo/')) {
        return AppRoutes.ngoDashboard;
      }

      if (role == UserRole.picker && !location.startsWith('/picker/')) {
        return AppRoutes.pickerDashboard;
      }

      if (role == UserRole.admin && location != AppRoutes.adminDashboard) {
        return AppRoutes.adminDashboard;
      }

      return null;
    },
    routes: [
      GoRoute(
        path: AppRoutes.splash,
        name: 'splash',
        builder: (context, state) => const SplashScreen(),
      ),
      GoRoute(
        path: AppRoutes.login,
        name: 'login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: AppRoutes.register,
        name: 'register',
        builder: (context, state) => const RegisterScreen(),
      ),
      GoRoute(
        path: AppRoutes.forgotPassword,
        name: 'forgot-password',
        builder: (context, state) => const ForgotPasswordScreen(),
      ),
      GoRoute(
        path: AppRoutes.otpVerification,
        name: 'otp-verification',
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>? ?? const {};
          return OtpVerificationScreen(
            identifier: (extra['identifier'] as String?) ?? '',
            message: extra['message'] as String?,
            externalDeliveryConfigured:
                (extra['externalDeliveryConfigured'] as bool?) ?? false,
            devOnlyResetToken: extra['devOnlyResetToken'] as String?,
          );
        },
      ),
      GoRoute(
        path: AppRoutes.resetPassword,
        name: 'reset-password',
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>? ?? const {};
          return ResetPasswordScreen(
            token: (extra['token'] as String?) ?? '',
          );
        },
      ),
      GoRoute(
        path: AppRoutes.categorySelection,
        name: 'donate-category',
        builder: (context, state) => const CategorySelectionScreen(),
      ),
      GoRoute(
        path: AppRoutes.addItem,
        name: 'donate-items',
        builder: (context, state) => const AddItemScreen(),
      ),
      GoRoute(
        path: AppRoutes.imageUpload,
        name: 'donate-photos',
        builder: (context, state) => const ImageUploadScreen(),
      ),
      GoRoute(
        path: AppRoutes.addressSelection,
        name: 'donate-address',
        builder: (context, state) => const AddressSelectionScreen(),
      ),
      GoRoute(
        path: AppRoutes.ngoSelection,
        name: 'donate-ngo',
        builder: (context, state) => const NgoSelectionScreen(),
      ),
      GoRoute(
        path: AppRoutes.pickupSchedule,
        name: 'donate-schedule',
        builder: (context, state) => const PickupScheduleScreen(),
      ),
      GoRoute(
        path: AppRoutes.donationReview,
        name: 'donate-review',
        builder: (context, state) => const DonationReviewScreen(),
      ),
      GoRoute(
        path: AppRoutes.donationSuccess,
        name: 'donate-success',
        builder: (context, state) => const DonationSuccessScreen(),
      ),
      GoRoute(
        path: AppRoutes.moneyDonation,
        name: 'donate-money',
        builder: (context, state) => const MoneyDonationScreen(),
      ),
      GoRoute(
        path: AppRoutes.ngoRegister,
        name: 'ngo-register',
        builder: (context, state) => const NgoRegistrationScreen(),
      ),
      ShellRoute(
        navigatorKey: ngoShellNavKey,
        observers: [ngoCanPopObserver],
        builder: (context, state, child) => NgoPortalShell(
          currentRoute: state.uri.path,
          shellNavigatorKey: ngoShellNavKey,
          canPopListenable: ngoCanPopObserver.canPop,
          child: child,
        ),
        routes: [
          GoRoute(
            path: AppRoutes.ngoDashboard,
            name: 'ngo-dashboard',
            builder: (context, state) => const NgoDashboardScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoProfile,
            name: 'ngo-profile',
            builder: (context, state) => const NgoProfileScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoRequirements,
            name: 'ngo-requirements',
            builder: (context, state) => const NgoRequirementsScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoDonations,
            name: 'ngo-donations',
            builder: (context, state) => const NgoIncomingDonationsScreen(),
            routes: [
              GoRoute(
                path: ':id',
                name: 'ngo-donation-detail',
                builder: (context, state) => NgoDonationDetailScreen(
                  donationId: state.pathParameters['id'] ?? '',
                ),
              ),
            ],
          ),
          GoRoute(
            path: AppRoutes.ngoPickups,
            name: 'ngo-pickups',
            builder: (context, state) => const NgoPickupManagementScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoReceived,
            name: 'ngo-received',
            builder: (context, state) => const NgoReceivedDonationsScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoDistribution,
            name: 'ngo-distribution',
            builder: (context, state) =>
                const NgoDistributionManagementScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoPickers,
            name: 'ngo-pickers',
            builder: (context, state) => const NgoPickersScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoMoney,
            name: 'ngo-money',
            builder: (context, state) => const NgoMoneyDonationsScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoReports,
            name: 'ngo-reports',
            builder: (context, state) => const NgoReportsScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoNotifications,
            name: 'ngo-notifications',
            builder: (context, state) => const NgoNotificationsScreen(),
          ),
          GoRoute(
            path: AppRoutes.ngoSettings,
            name: 'ngo-settings',
            builder: (context, state) => const NgoSettingsScreen(),
          ),
        ],
      ),
      GoRoute(
        path: AppRoutes.adminDashboard,
        name: 'admin-dashboard',
        builder: (context, state) => const AdminNgoVerificationScreen(),
      ),
      GoRoute(
        path: AppRoutes.pickerRegister,
        name: 'picker-register',
        builder: (context, state) => const PickerRegistrationScreen(),
      ),
      ShellRoute(
        navigatorKey: pickerShellNavKey,
        observers: [pickerCanPopObserver],
        builder: (context, state, child) => PickerPortalShell(
          currentRoute: state.uri.path,
          shellNavigatorKey: pickerShellNavKey,
          canPopListenable: pickerCanPopObserver.canPop,
          child: child,
        ),
        routes: [
          GoRoute(
            path: AppRoutes.pickerDashboard,
            name: 'picker-dashboard',
            builder: (context, state) => const PickerDashboardScreen(),
          ),
          GoRoute(
            path: AppRoutes.pickerProfile,
            name: 'picker-profile',
            builder: (context, state) => const PickerProfileScreen(),
          ),
          GoRoute(
            path: AppRoutes.pickerAssignments,
            name: 'picker-assignments',
            builder: (context, state) => const PickerAssignmentsScreen(),
            routes: [
              GoRoute(
                path: ':id',
                name: 'picker-assignment-details',
                builder: (context, state) => PickerAssignmentDetailScreen(
                  assignmentId: state.pathParameters['id'] ?? '',
                ),
              ),
            ],
          ),
          GoRoute(
            path: AppRoutes.pickerDeliveries,
            name: 'picker-deliveries',
            builder: (context, state) => const PickerActiveDeliveriesScreen(),
          ),
          GoRoute(
            path: AppRoutes.pickerProofs,
            name: 'picker-proofs',
            builder: (context, state) => const PickerProofsScreen(),
          ),
          GoRoute(
            path: AppRoutes.pickerHistory,
            name: 'picker-history',
            builder: (context, state) => const PickerHistoryScreen(),
          ),
          GoRoute(
            path: AppRoutes.pickerSettings,
            name: 'picker-settings',
            builder: (context, state) => const PickerSettingsScreen(),
          ),
        ],
      ),
      GoRoute(
        path: AppRoutes.ngos,
        name: 'ngos',
        builder: (context, state) => const NgoListScreen(),
        routes: [
          GoRoute(
            path: ':id',
            name: 'ngo-details',
            builder: (context, state) => NgoDetailsScreen(
              ngoId: state.pathParameters['id'] ?? '',
            ),
          ),
        ],
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return DonorShellScreen(navigationShell: navigationShell);
        },
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.explore,
                name: 'explore',
                builder: (context, state) => const ExploreScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.donate,
                name: 'donate',
                builder: (context, state) => const DonateLandingScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.history,
                name: 'history',
                builder: (context, state) => const HistoryScreen(),
                routes: [
                  GoRoute(
                    path: 'details/:id',
                    name: 'donation-details',
                    builder: (context, state) => DonationDetailsScreen(
                      donationId: state.pathParameters['id'] ?? '',
                    ),
                  ),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.profile,
                name: 'profile',
                builder: (context, state) => const ProfileScreen(),
                routes: [
                  GoRoute(
                    path: 'edit',
                    name: 'edit-profile',
                    builder: (context, state) => const EditProfileScreen(),
                  ),
                  GoRoute(
                    path: 'settings',
                    name: 'account-settings',
                    builder: (context, state) => const AccountSettingsScreen(),
                  ),
                  GoRoute(
                    path: 'privacy',
                    name: 'privacy-info',
                    builder: (context, state) => const PrivacyInfoScreen(),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    ],
  );
});
