import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

/// NGO Dashboard content rendered inside the persistent [NgoPortalShell].
/// Renders cached data or clean skeletons immediately without blocking the shell.
class NgoDashboardScreen extends ConsumerWidget {
  const NgoDashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    final profileAsync = ref.watch(myNgoProfileProvider);
    final statsAsync = ref.watch(ngoDashboardStatsProvider);

    if (profileAsync.isLoading && !profileAsync.hasValue) {
      return const PortalDashboardSkeleton();
    }

    if (profileAsync.hasError && !profileAsync.hasValue) {
      return ErrorStateWidget(
        message: profileAsync.error.toString(),
        onRetry: () {
          ref.invalidate(myNgoProfileProvider);
          ref.invalidate(ngoDashboardStatsProvider);
        },
      );
    }

    final profile = profileAsync.valueOrNull;
    if (profile == null) {
      return RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(myNgoProfileProvider);
          await ref.read(myNgoProfileProvider.future);
        },
        child: ListView(
          padding: const EdgeInsets.all(AppDimensions.screenPadding),
          children: [
            const SizedBox(height: AppDimensions.xl),
            EmptyStateWidget(
              icon: Icons.apartment_rounded,
              title: 'Register Your Organization',
              subtitle:
                  'Welcome, ${user?.fullName ?? 'Partner'}. Complete your NGO profile and upload registration documents so ARPIVA can verify your organization.',
              actionLabel: 'Complete NGO Registration',
              onAction: () => context.push(AppRoutes.ngoRegister),
            ),
          ],
        ),
      );
    }

    final stats = statsAsync.valueOrNull ?? const NgoDashboardStatsEntity();
    final isRefreshing = profileAsync.isLoading || statsAsync.isLoading;

    final kpiGrid = ResponsiveGrid(
      desktopColumns: 4,
      tabletColumns: 4,
      spacing: AppDimensions.sm,
      runSpacing: AppDimensions.sm,
      children: [
        _KpiCard(
          label: 'Total Requests',
          value: stats.totalRequests,
          icon: Icons.inbox_rounded,
          color: AppColors.primary,
          onTap: () => context.go(AppRoutes.ngoDonations),
        ),
        _KpiCard(
          label: 'Pending Review',
          value: stats.pendingRequests,
          icon: Icons.pending_actions_rounded,
          color: AppColors.warning,
          onTap: () {
            ref
                .read(ngoIncomingStatusFilterProvider.notifier)
                .setStatus('PENDING');
            context.push(AppRoutes.ngoDonations);
          },
        ),
        _KpiCard(
          label: 'Upcoming Pickups',
          value: stats.upcomingPickups,
          icon: Icons.local_shipping_rounded,
          color: AppColors.info,
          onTap: () => context.push(AppRoutes.ngoPickups),
        ),
        _KpiCard(
          label: 'Distribution',
          value: stats.pendingDistribution,
          icon: Icons.volunteer_activism_rounded,
          color: AppColors.secondary,
          onTap: () => context.push(AppRoutes.ngoDistribution),
        ),
      ],
    );

    final secondaryStatsRow = ResponsiveGrid(
      desktopColumns: 3,
      tabletColumns: 3,
      children: [
        _KpiCard(
          label: 'Accepted Donations',
          value: stats.acceptedDonations,
          icon: Icons.thumb_up_alt_outlined,
          color: AppColors.primary,
        ),
        _KpiCard(
          label: 'Items Received',
          value: stats.itemsReceived,
          icon: Icons.inventory_2_outlined,
          color: AppColors.success,
          onTap: () => context.push(AppRoutes.ngoReceived),
        ),
        _KpiCard(
          label: 'Completed Lifecycles',
          value: stats.completedDonations,
          icon: Icons.task_alt_rounded,
          color: AppColors.success,
          onTap: () => context.push(AppRoutes.ngoReports),
        ),
      ],
    );

    final profileCard = AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  profile.organizationName,
                  style: AppTextStyles.headlineMedium,
                ),
              ),
              if (profile.isVerified)
                const Chip(
                  avatar: Icon(
                    Icons.verified_rounded,
                    size: 18,
                    color: AppColors.success,
                  ),
                  label: Text('Verified'),
                  backgroundColor: AppColors.successLight,
                ),
            ],
          ),
          const SizedBox(height: AppDimensions.xs),
          Text(
            profile.location,
            style: AppTextStyles.bodyMedium,
          ),
          const SizedBox(height: AppDimensions.sm),
          Text(
            profile.description,
            style: AppTextStyles.bodyLarge,
          ),
          if (profile.acceptedCategories.isNotEmpty) ...[
            const SizedBox(height: AppDimensions.md),
            Wrap(
              spacing: AppDimensions.sm,
              runSpacing: AppDimensions.xs,
              children: profile.acceptedCategories
                  .map(
                    (category) => Chip(
                      label: Text(category),
                      backgroundColor: AppColors.primaryLight,
                    ),
                  )
                  .toList(),
            ),
          ],
          const SizedBox(height: AppDimensions.md),
          OutlinedButton.icon(
            onPressed: () => context.push(AppRoutes.ngoProfile),
            icon: const Icon(Icons.edit_document),
            label: const Text('Edit Profile & Documents'),
          ),
        ],
      ),
    );

    final actionsColumn = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _ActionTile(
          icon: Icons.inbox_rounded,
          title: 'Incoming Donations',
          subtitle: profile.isVerified
              ? 'Review pending donor submissions, accept or reject, assign pickers & confirm receipt.'
              : 'Available for viewing; acceptance unlocks once verified.',
          onTap: () => context.push(AppRoutes.ngoDonations),
        ),
        const SizedBox(height: AppDimensions.md),
        _ActionTile(
          icon: Icons.checklist_rounded,
          title: 'NGO Requirements',
          subtitle:
              'Publish needed items and quantities for donors in Explore.',
          onTap: () => context.push(AppRoutes.ngoRequirements),
        ),
        const SizedBox(height: AppDimensions.md),
        _ActionTile(
          icon: Icons.local_shipping_outlined,
          title: 'Pickers Team (Add & Assign)',
          subtitle: profile.isVerified
              ? 'Add verified pickers for your NGO and assign collection jobs.'
              : 'Available once your NGO is verified by Admin.',
          onTap: () => context.push(AppRoutes.ngoPickers),
        ),
        const SizedBox(height: AppDimensions.md),
        _ActionTile(
          icon: Icons.volunteer_activism_outlined,
          title: 'Distribution Management',
          subtitle:
              'Record distributed quantities, upload photo proof, and complete donations.',
          onTap: () => context.push(AppRoutes.ngoDistribution),
        ),
      ],
    );

    final activityCard = AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Recent Activity',
                style: AppTextStyles.titleMedium,
              ),
              TextButton(
                onPressed: () => context.push(AppRoutes.ngoDonations),
                child: const Text('View All'),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.sm),
          if (statsAsync.isLoading && !statsAsync.hasValue)
            const Column(
              children: [
                SkeletonBox(height: 52, radius: 10),
                SizedBox(height: 8),
                SkeletonBox(height: 52, radius: 10),
              ],
            )
          else if (statsAsync.hasError && !statsAsync.hasValue)
            TextButton.icon(
              onPressed: () => ref.invalidate(ngoDashboardStatsProvider),
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: const Text('Could not load activity. Tap to retry.'),
            )
          else if (stats.recentActivities.isEmpty)
            const Text(
              'No donation activity recorded yet. Donor requests and status updates will appear here.',
              style: AppTextStyles.bodyMedium,
            )
          else
            ...stats.recentActivities.map(
              (act) => Padding(
                padding: const EdgeInsets.only(bottom: AppDimensions.sm),
                child: InkWell(
                  borderRadius: BorderRadius.circular(10),
                  onTap: () => context.push(
                    AppRoutes.ngoDonationDetailPath(act.donationId),
                  ),
                  child: Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceVariant,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                act.donationCode,
                                style: AppTextStyles.labelLarge,
                              ),
                              if (act.remarks != null && act.remarks!.isNotEmpty)
                                Text(
                                  act.remarks!,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: AppTextStyles.bodySmall,
                                ),
                              Text(
                                DateFormat('dd MMM yyyy, hh:mm a')
                                    .format(act.createdAt.toLocal()),
                                style: AppTextStyles.bodySmall,
                              ),
                            ],
                          ),
                        ),
                        StatusBadge(status: act.status),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );

    return Column(
      children: [
        if (isRefreshing) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(myNgoProfileProvider);
              ref.invalidate(ngoDashboardStatsProvider);
              await ref.read(myNgoProfileProvider.future);
            },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: AppBreakpoints.pagePadding(context),
              child: ResponsivePageContainer(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _VerificationBanner(profile: profile),
                    const SizedBox(height: AppDimensions.md),
                    kpiGrid,
                    const SizedBox(height: AppDimensions.md),
                    if (AppBreakpoints.isDesktop(context))
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 5,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                profileCard,
                                const SizedBox(height: AppDimensions.lg),
                                activityCard,
                              ],
                            ),
                          ),
                          const SizedBox(width: AppDimensions.lg),
                          Expanded(
                            flex: 4,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                actionsColumn,
                                const SizedBox(height: AppDimensions.lg),
                                secondaryStatsRow,
                              ],
                            ),
                          ),
                        ],
                      )
                    else ...[
                      actionsColumn,
                      const SizedBox(height: AppDimensions.lg),
                      profileCard,
                      const SizedBox(height: AppDimensions.lg),
                      secondaryStatsRow,
                      const SizedBox(height: AppDimensions.lg),
                      activityCard,
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _KpiCard extends StatelessWidget {
  const _KpiCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    this.onTap,
  });

  final String label;
  final int value;
  final IconData icon;
  final Color color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.all(AppDimensions.md),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: color, size: 22),
          ),
          const SizedBox(width: AppDimensions.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '$value',
                  style: AppTextStyles.headlineMedium.copyWith(color: color),
                ),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.bodySmall,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _VerificationBanner extends StatelessWidget {
  const _VerificationBanner({required this.profile});

  final MyNgoProfileEntity profile;

  @override
  Widget build(BuildContext context) {
    final status = profile.verificationStatus;
    Color bg = AppColors.warningLight;
    Color fg = AppColors.warning;
    IconData icon = Icons.hourglass_top_rounded;
    String message =
        'Your NGO profile is pending Admin review. Once verified, you can publish requirements and accept donor items.';

    if (status == NgoVerificationStatus.verified) {
      bg = AppColors.successLight;
      fg = AppColors.success;
      icon = Icons.verified_user_rounded;
      message =
          'Verified NGO Partner: Donors can discover your NGO, select you for donations, and view your published requirements.';
    } else if (status == NgoVerificationStatus.rejected) {
      bg = AppColors.errorLight;
      fg = AppColors.error;
      icon = Icons.error_outline_rounded;
      message =
          'Verification rejected${profile.rejectionReason != null ? ': ${profile.rejectionReason}' : '.'}';
    } else if (status == NgoVerificationStatus.moreInfoRequired) {
      bg = AppColors.warningLight;
      fg = AppColors.warning;
      icon = Icons.info_outline_rounded;
      message =
          'Admin requested additional details${profile.rejectionReason != null ? ': ${profile.rejectionReason}' : '.'}';
    }

    return Container(
      padding: const EdgeInsets.all(AppDimensions.md),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: fg.withValues(alpha: 0.3)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: fg, size: AppDimensions.iconMd),
          const SizedBox(width: AppDimensions.sm),
          Expanded(
            child: Text(
              message,
              style: AppTextStyles.bodyMedium.copyWith(color: fg),
            ),
          ),
        ],
      ),
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: onTap,
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AppColors.primaryLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Icon(icon, color: AppColors.primary),
          ),
          const SizedBox(width: AppDimensions.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: AppTextStyles.titleMedium),
                const SizedBox(height: 2),
                Text(subtitle, style: AppTextStyles.bodyMedium),
              ],
            ),
          ),
          const Icon(
            Icons.chevron_right_rounded,
            color: AppColors.textSecondary,
          ),
        ],
      ),
    );
  }
}
