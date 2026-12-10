import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/arpiva_logo.dart';
import '../../../../core/widgets/authenticated_image.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

class _NgoNavItem {
  const _NgoNavItem({
    required this.route,
    required this.label,
    required this.pageTitle,
    required this.icon,
    required this.selectedIcon,
  });

  final String route;
  final String label;
  final String pageTitle;
  final IconData icon;
  final IconData selectedIcon;
}

const _ngoNavItems = [
  _NgoNavItem(
    route: AppRoutes.ngoDashboard,
    label: 'Dashboard',
    pageTitle: 'ARPIVA NGO Portal',
    icon: Icons.dashboard_outlined,
    selectedIcon: Icons.dashboard_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoProfile,
    label: 'My Profile',
    pageTitle: 'My NGO Profile',
    icon: Icons.apartment_outlined,
    selectedIcon: Icons.apartment_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoDonations,
    label: 'Donation Requests',
    pageTitle: 'Donation Requests',
    icon: Icons.inbox_outlined,
    selectedIcon: Icons.inbox_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoPickups,
    label: 'Pickup Management',
    pageTitle: 'Pickup Management',
    icon: Icons.local_shipping_outlined,
    selectedIcon: Icons.local_shipping_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoReceived,
    label: 'Received Donations',
    pageTitle: 'Received Donations',
    icon: Icons.inventory_2_outlined,
    selectedIcon: Icons.inventory_2_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoDistribution,
    label: 'Distribution',
    pageTitle: 'Distribution Management',
    icon: Icons.volunteer_activism_outlined,
    selectedIcon: Icons.volunteer_activism_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoRequirements,
    label: 'Requirements',
    pageTitle: 'NGO Requirements',
    icon: Icons.checklist_outlined,
    selectedIcon: Icons.checklist_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoPickers,
    label: 'Pickers Team',
    pageTitle: 'Pickers Team',
    icon: Icons.groups_outlined,
    selectedIcon: Icons.groups_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoMoney,
    label: 'Money Donations',
    pageTitle: 'Money Donations',
    icon: Icons.qr_code_2_outlined,
    selectedIcon: Icons.qr_code_2_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoReports,
    label: 'Reports',
    pageTitle: 'NGO Reports',
    icon: Icons.analytics_outlined,
    selectedIcon: Icons.analytics_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoNotifications,
    label: 'Notifications',
    pageTitle: 'Notifications',
    icon: Icons.notifications_outlined,
    selectedIcon: Icons.notifications_rounded,
  ),
  _NgoNavItem(
    route: AppRoutes.ngoSettings,
    label: 'Settings',
    pageTitle: 'NGO Settings',
    icon: Icons.settings_outlined,
    selectedIcon: Icons.settings_rounded,
  ),
];

/// Persistent ShellRoute frame for the entire NGO Portal.
/// Keeps the sidebar and header bar mounted continuously while only the child
/// route view swaps inside the main content area.
class NgoPortalShell extends ConsumerWidget {
  const NgoPortalShell({
    required this.currentRoute,
    required this.child,
    this.shellNavigatorKey,
    this.canPopListenable,
    super.key,
  });

  final String currentRoute;
  final Widget child;
  final GlobalKey<NavigatorState>? shellNavigatorKey;
  final ValueListenable<bool>? canPopListenable;

  String _resolveTitle(String path) {
    if (path.startsWith('/ngo/donations/')) return 'Donation Details';
    if (path == AppRoutes.ngoRegister) return 'NGO Profile & Verification';
    for (final item in _ngoNavItems) {
      if (item.route == path) return item.pageTitle;
    }
    return 'ARPIVA NGO Portal';
  }

  Future<void> _confirmSignOut(BuildContext context, WidgetRef ref) async {
    final confirmed = await ConfirmationDialog.show(
      context,
      title: 'Sign out?',
      message:
          'You will need to sign in again to manage NGO donations, pickups, and distributions.',
      confirmLabel: 'Sign Out',
      destructive: true,
    );
    if (confirmed && context.mounted) {
      await ref.read(authProvider.notifier).logout();
    }
  }

  void _refreshActiveModule(WidgetRef ref, String path) {
    ref.invalidate(myNgoProfileProvider);
    if (path == AppRoutes.ngoDashboard) {
      ref.invalidate(ngoDashboardStatsProvider);
    } else if (path == AppRoutes.ngoDonations ||
        path.startsWith('/ngo/donations/')) {
      ref.invalidate(ngoIncomingDonationsProvider);
    } else if (path == AppRoutes.ngoPickups) {
      ref.invalidate(ngoPickupDonationsProvider);
    } else if (path == AppRoutes.ngoReceived) {
      ref.invalidate(ngoReceivedDonationsProvider);
    } else if (path == AppRoutes.ngoDistribution) {
      ref.invalidate(ngoDistributionsProvider);
    } else if (path == AppRoutes.ngoRequirements) {
      ref.invalidate(myNgoRequirementsProvider);
    } else if (path == AppRoutes.ngoPickers) {
      ref.invalidate(ngoPickersProvider);
    } else if (path == AppRoutes.ngoMoney) {
      ref.invalidate(ngoMoneyDonationsProvider);
    } else if (path == AppRoutes.ngoReports) {
      ref.invalidate(ngoReportsProvider);
    } else if (path == AppRoutes.ngoNotifications) {
      ref.invalidate(ngoNotificationsProvider);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDesktop = AppBreakpoints.isDesktop(context);
    final profile = ref.watch(myNgoProfileProvider).valueOrNull;
    final title = _resolveTitle(currentRoute);
    final listenable = canPopListenable ?? ValueNotifier<bool>(false);

    final sidebar = _NgoSidebar(
      currentRoute: currentRoute,
      profile: profile,
      onNavigate: (route) {
        if (!isDesktop && Scaffold.maybeOf(context)?.isDrawerOpen == true) {
          Navigator.of(context).pop();
        }
        if (route != currentRoute) {
          context.go(route);
        }
      },
      onLogout: () => _confirmSignOut(context, ref),
    );

    return ValueListenableBuilder<bool>(
      valueListenable: listenable,
      builder: (context, shellCanPop, _) {
        final canPop = shellCanPop || GoRouter.of(context).canPop();
        final headerBar = AppBar(
          automaticallyImplyLeading: isDesktop ? canPop : true,
          leading: canPop
              ? BackButton(
                  onPressed: () {
                    final shellNav = shellNavigatorKey?.currentState;
                    if (shellNav != null && shellNav.canPop()) {
                      shellNav.pop();
                    } else {
                      context.pop();
                    }
                  },
                )
              : null,
          title: Text(title, overflow: TextOverflow.ellipsis),
          actions: [
            if (currentRoute == AppRoutes.ngoDonations)
              TextButton.icon(
                onPressed: () => context.push(AppRoutes.ngoPickers),
                icon: const Icon(Icons.local_shipping_outlined, size: 18),
                label: const Text('Pickers Team'),
              ),
            IconButton(
              tooltip: 'Refresh section',
              icon: const Icon(Icons.refresh_rounded),
              onPressed: () => _refreshActiveModule(ref, currentRoute),
            ),
            if (!isDesktop && !canPop)
              IconButton(
                tooltip: 'Logout',
                icon: const Icon(Icons.logout_rounded),
                onPressed: () => _confirmSignOut(context, ref),
              ),
          ],
        );

        if (isDesktop) {
          return Scaffold(
            backgroundColor: AppColors.background,
            body: Row(
              children: [
                SizedBox(width: 256, child: sidebar),
                const VerticalDivider(
                  width: 1,
                  thickness: 1,
                  color: AppColors.border,
                ),
                Expanded(
                  child: Column(
                    children: [
                      headerBar,
                      Expanded(child: child),
                    ],
                  ),
                ),
              ],
            ),
          );
        }

        return Scaffold(
          backgroundColor: AppColors.background,
          appBar: headerBar,
          drawer: canPop ? null : Drawer(child: sidebar),
          body: child,
        );
      },
    );
  }
}

class _NgoSidebar extends StatelessWidget {
  const _NgoSidebar({
    required this.currentRoute,
    required this.profile,
    required this.onNavigate,
    required this.onLogout,
  });

  final String currentRoute;
  final MyNgoProfileEntity? profile;
  final ValueChanged<String> onNavigate;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    final orgName = profile?.organizationName ?? 'ARPIVA Partner NGO';
    final isVerified = profile?.isVerified ?? false;

    return Material(
      color: AppColors.surface,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      ArpivaLogo(size: 32, showWordmark: false),
                      SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'ARPIVA',
                              style: AppTextStyles.titleMedium,
                            ),
                            Text(
                              'NGO Workspace',
                              style: AppTextStyles.labelSmall,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppDimensions.md),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceVariant,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: Row(
                      children: [
                        if (profile?.imageUrl != null &&
                            profile!.imageUrl!.isNotEmpty)
                          AuthenticatedImage(
                            url: profile!.imageUrl!,
                            width: 36,
                            height: 36,
                            borderRadius: BorderRadius.circular(8),
                          )
                        else
                          CircleAvatar(
                            radius: 18,
                            backgroundColor: AppColors.primaryLight,
                            child: Text(
                              orgName.isNotEmpty
                                  ? orgName[0].toUpperCase()
                                  : 'N',
                              style: AppTextStyles.titleMedium
                                  .copyWith(color: AppColors.primary),
                            ),
                          ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                orgName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTextStyles.labelLarge,
                              ),
                              Row(
                                children: [
                                  Icon(
                                    isVerified
                                        ? Icons.verified_rounded
                                        : Icons.hourglass_bottom_rounded,
                                    size: 13,
                                    color: isVerified
                                        ? AppColors.success
                                        : AppColors.warning,
                                  ),
                                  const SizedBox(width: 4),
                                  Expanded(
                                    child: Text(
                                      isVerified
                                          ? 'Verified NGO'
                                          : 'Pending Verification',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: AppTextStyles.bodySmall.copyWith(
                                        color: isVerified
                                            ? AppColors.success
                                            : AppColors.warning,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 8,
                ),
                children: _ngoNavItems.map((item) {
                  final selected = currentRoute == item.route ||
                      (item.route == AppRoutes.ngoDonations &&
                          currentRoute.startsWith('/ngo/donations/'));
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 2),
                    child: ListTile(
                      dense: true,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                      selected: selected,
                      selectedTileColor: AppColors.primaryLight,
                      leading: Icon(
                        selected ? item.selectedIcon : item.icon,
                        size: 20,
                        color: selected
                            ? AppColors.primary
                            : AppColors.textSecondary,
                      ),
                      title: Text(
                        item.label,
                        style: AppTextStyles.bodyMedium.copyWith(
                          color: selected
                              ? AppColors.primary
                              : AppColors.textPrimary,
                          fontWeight:
                              selected ? FontWeight.w600 : FontWeight.w500,
                        ),
                      ),
                      onTap: () => onNavigate(item.route),
                    ),
                  );
                }).toList(),
              ),
            ),
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.all(10),
              child: ListTile(
                dense: true,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
                leading: const Icon(
                  Icons.logout_rounded,
                  size: 20,
                  color: AppColors.error,
                ),
                title: Text(
                  'Sign Out',
                  style: AppTextStyles.bodyMedium.copyWith(
                    color: AppColors.error,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                onTap: onLogout,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
