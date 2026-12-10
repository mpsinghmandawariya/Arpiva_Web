import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/arpiva_logo.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../domain/entities/picker_entities.dart';
import '../providers/picker_provider.dart';

class _PickerNavItem {
  const _PickerNavItem({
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

const _pickerNavItems = [
  _PickerNavItem(
    route: AppRoutes.pickerDashboard,
    label: 'Dashboard',
    pageTitle: 'ARPIVA Picker Hub',
    icon: Icons.dashboard_outlined,
    selectedIcon: Icons.dashboard_rounded,
  ),
  _PickerNavItem(
    route: AppRoutes.pickerProfile,
    label: 'My Profile',
    pageTitle: 'Picker Profile & Docs',
    icon: Icons.badge_outlined,
    selectedIcon: Icons.badge_rounded,
  ),
  _PickerNavItem(
    route: AppRoutes.pickerAssignments,
    label: 'Assigned Pickups',
    pageTitle: 'Pickups & Assignments',
    icon: Icons.assignment_outlined,
    selectedIcon: Icons.assignment_rounded,
  ),
  _PickerNavItem(
    route: AppRoutes.pickerDeliveries,
    label: 'Active Deliveries',
    pageTitle: 'Active Deliveries',
    icon: Icons.local_shipping_outlined,
    selectedIcon: Icons.local_shipping_rounded,
  ),
  _PickerNavItem(
    route: AppRoutes.pickerProofs,
    label: 'Pickup & Delivery Proof',
    pageTitle: 'Pickup & Delivery Proofs',
    icon: Icons.photo_library_outlined,
    selectedIcon: Icons.photo_library_rounded,
  ),
  _PickerNavItem(
    route: AppRoutes.pickerHistory,
    label: 'History',
    pageTitle: 'Pickup & Delivery History',
    icon: Icons.history_outlined,
    selectedIcon: Icons.history_rounded,
  ),
  _PickerNavItem(
    route: AppRoutes.pickerSettings,
    label: 'Settings',
    pageTitle: 'Picker Settings',
    icon: Icons.settings_outlined,
    selectedIcon: Icons.settings_rounded,
  ),
];

/// Persistent ShellRoute wrapper for the entire Picker workspace.
/// Keeps sidebar and header mounted continuously across module switches.
class PickerPortalShell extends ConsumerWidget {
  const PickerPortalShell({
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
    if (path.startsWith('/picker/assignments/')) return 'Assignment Workflow';
    if (path == AppRoutes.pickerRegister) return 'Picker Registration & Docs';
    for (final item in _pickerNavItems) {
      if (item.route == path) return item.pageTitle;
    }
    return 'ARPIVA Picker Hub';
  }

  Future<void> _confirmSignOut(BuildContext context, WidgetRef ref) async {
    final confirmed = await ConfirmationDialog.show(
      context,
      title: 'Sign out?',
      message: 'Sign out of your ARPIVA Picker account?',
      confirmLabel: 'Sign Out',
      destructive: true,
    );
    if (confirmed && context.mounted) {
      await ref.read(authProvider.notifier).logout();
    }
  }

  void _refreshActiveModule(WidgetRef ref, String path) {
    ref.invalidate(myPickerProfileProvider);
    ref.invalidate(pickerAvailableDonationsProvider);
    ref.invalidate(pickerAssignmentsProvider);
    ref.invalidate(pickerAllMyAssignmentsProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDesktop = AppBreakpoints.isDesktop(context);
    final profile = ref.watch(myPickerProfileProvider).valueOrNull;
    final title = _resolveTitle(currentRoute);
    final listenable = canPopListenable ?? ValueNotifier<bool>(false);

    final sidebar = _PickerSidebar(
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
            IconButton(
              tooltip: 'Refresh dashboard',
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

class _PickerSidebar extends StatelessWidget {
  const _PickerSidebar({
    required this.currentRoute,
    required this.profile,
    required this.onNavigate,
    required this.onLogout,
  });

  final String currentRoute;
  final PickerProfileEntity? profile;
  final ValueChanged<String> onNavigate;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    final name = profile?.fullName ?? 'ARPIVA Picker';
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
                            Text('ARPIVA', style: AppTextStyles.titleMedium),
                            Text('Picker Workspace',
                                style: AppTextStyles.labelSmall),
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
                        CircleAvatar(
                          radius: 18,
                          backgroundColor: AppColors.primaryLight,
                          child: Text(
                            name.isNotEmpty ? name[0].toUpperCase() : 'P',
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
                                name,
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
                                          ? 'Verified Picker'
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
                children: _pickerNavItems.map((item) {
                  final selected = currentRoute == item.route ||
                      (item.route == AppRoutes.pickerAssignments &&
                          currentRoute.startsWith('/picker/assignments/'));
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
