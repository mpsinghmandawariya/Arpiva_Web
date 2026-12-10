import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../../ngo/domain/entities/ngo_management_entities.dart';
import '../../domain/entities/picker_entities.dart';
import '../providers/picker_provider.dart';

/// Full-screen enterprise dashboard for Picker accounts showing verification,
/// availability, aligned KPI summary, open donations to pick, and active jobs.
class PickerDashboardScreen extends ConsumerStatefulWidget {
  const PickerDashboardScreen({super.key});

  @override
  ConsumerState<PickerDashboardScreen> createState() =>
      _PickerDashboardScreenState();
}

class _PickerDashboardScreenState extends ConsumerState<PickerDashboardScreen> {
  bool _togglingAvailability = false;
  String? _pickingDonationId;

  Future<void> _toggleAvailability(bool nextValue) async {
    setState(() => _togglingAvailability = true);
    try {
      await ref.read(pickerRepositoryProvider).updateAvailability(nextValue);
      ref.invalidate(myPickerProfileProvider);
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _togglingAvailability = false);
    }
  }

  Future<void> _pickAvailableDonation(
    AvailablePickupDonationEntity job,
  ) async {
    setState(() => _pickingDonationId = job.donationId);
    try {
      final created = await ref
          .read(pickerRepositoryProvider)
          .pickDonation(job.donationId);
      ref.invalidate(pickerAvailableDonationsProvider);
      ref.invalidate(pickerAssignmentsProvider);
      ref.invalidate(myPickerProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Picked job ${job.donationCode}.')),
      );
      context.push(AppRoutes.pickerAssignmentDetailsPath(created.id));
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _pickingDonationId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final profileAsync = ref.watch(myPickerProfileProvider);
    final availableAsync = ref.watch(pickerAvailableDonationsProvider);
    final assignmentsAsync = ref.watch(pickerAssignmentsProvider);

    if (profileAsync.isLoading && !profileAsync.hasValue) {
      return const PortalDashboardSkeleton();
    }

    if (profileAsync.hasError && !profileAsync.hasValue) {
      return ErrorStateWidget(
        message: profileAsync.error.toString(),
        onRetry: () => ref.invalidate(myPickerProfileProvider),
      );
    }

    final profile = profileAsync.valueOrNull;

    return Column(
      children: [
        if (profileAsync.isLoading ||
            availableAsync.isLoading ||
            assignmentsAsync.isLoading)
          const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(myPickerProfileProvider);
              ref.invalidate(pickerAvailableDonationsProvider);
              ref.invalidate(pickerAssignmentsProvider);
              await ref.read(myPickerProfileProvider.future);
            },
            child: () {
              if (profile == null) {
                return SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: AppBreakpoints.pagePadding(context),
                  child: ResponsivePageContainer(
                    child: Padding(
                      padding: const EdgeInsets.only(top: AppDimensions.xl),
                      child: EmptyStateWidget(
                        icon: Icons.local_shipping_outlined,
                        title: 'Complete Picker Registration',
                        subtitle:
                            'Welcome, ${user?.fullName ?? 'Picker'}. Add your address details and upload an identity document for admin verification.',
                        actionLabel: 'Register as Picker',
                        onAction: () => context.push(AppRoutes.pickerRegister),
                      ),
                    ),
                  ),
                );
              }

            final metrics = profile.dashboard;
            final metricItems = [
              (
                'New Assignments',
                metrics.newAssignments,
                Icons.assignment_late_outlined,
                AppColors.warning,
                AppRoutes.pickerAssignments,
              ),
              (
                'Upcoming Pickups',
                metrics.upcomingPickups,
                Icons.event_available_outlined,
                AppColors.primary,
                AppRoutes.pickerAssignments,
              ),
              (
                "Today's Pickups",
                metrics.todaysPickups,
                Icons.today_outlined,
                AppColors.info,
                AppRoutes.pickerAssignments,
              ),
              (
                'Pickups Done',
                metrics.pickupsCompleted,
                Icons.check_circle_outline_rounded,
                AppColors.success,
                AppRoutes.pickerProofs,
              ),
              (
                'Deliveries Pending',
                metrics.deliveriesPending,
                Icons.local_shipping_outlined,
                AppColors.secondary,
                AppRoutes.pickerDeliveries,
              ),
              (
                'Completed',
                metrics.completedDeliveries,
                Icons.task_alt_rounded,
                AppColors.success,
                AppRoutes.pickerHistory,
              ),
            ];

            final openPickupsPane = Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Available Pickups to Pick',
                        style: AppTextStyles.titleLarge,
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        ref
                            .read(pickerAssignmentFilterProvider.notifier)
                            .setFilter('OPEN');
                        context.push(AppRoutes.pickerAssignments);
                      },
                      child: const Text('See Pool'),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.sm),
                if (!profile.isVerified)
                  const AppCard(
                    child: Text(
                      'Admin or NGO verification is required before you can pick open donations.',
                      style: AppTextStyles.bodyMedium,
                    ),
                  )
                else
                  availableAsync.when(
                    loading: () => const LoadingSkeletonCard(height: 120),
                    error: (err, _) => ErrorStateWidget(
                      message: err is Failure ? err.message : err.toString(),
                      onRetry: () =>
                          ref.invalidate(pickerAvailableDonationsProvider),
                    ),
                    data: (openJobs) {
                      if (openJobs.isEmpty) {
                        return const AppCard(
                          child: Text(
                            'No open NGO-accepted donations waiting right now. Assigned jobs appear on the right.',
                            style: AppTextStyles.bodyMedium,
                          ),
                        );
                      }

                      return Column(
                        children: [
                          for (final job in openJobs.take(4)) ...[
                            AppCard(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          job.donationCode,
                                          style: AppTextStyles.titleMedium,
                                        ),
                                      ),
                                      StatusBadge(status: job.status),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Donor: ${job.donorName} -> NGO: ${job.ngoName}',
                                    style: AppTextStyles.bodyMedium,
                                  ),
                                  if (job.pickupAddress != null)
                                    Text(
                                      'Pickup: ${job.pickupAddress}',
                                      style: AppTextStyles.bodySmall,
                                    ),
                                  Text(
                                    'Slot: ${DateFormat.yMMMd().format(job.pickupDate)} (${job.pickupTimeSlot})',
                                    style: AppTextStyles.bodySmall,
                                  ),
                                  const SizedBox(height: AppDimensions.sm),
                                  SizedBox(
                                    width: double.infinity,
                                    child: FilledButton.icon(
                                      onPressed: _pickingDonationId != null ||
                                              !profile.isAvailable
                                          ? null
                                          : () => _pickAvailableDonation(job),
                                      icon: const Icon(
                                        Icons.pan_tool_alt_rounded,
                                        size: 18,
                                      ),
                                      label: Text(
                                        _pickingDonationId == job.donationId
                                            ? 'Picking...'
                                            : 'Pick This Job',
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: AppDimensions.md),
                          ],
                        ],
                      );
                    },
                  ),
              ],
            );

            final myAssignmentsPane = Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'My Active & Assigned Pickups',
                        style: AppTextStyles.titleLarge,
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        ref
                            .read(pickerAssignmentFilterProvider.notifier)
                            .setFilter('ALL');
                        context.push(AppRoutes.pickerAssignments);
                      },
                      child: const Text('All Jobs'),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.sm),
                assignmentsAsync.when(
                  loading: () => const LoadingSkeletonCard(height: 120),
                  error: (err, _) => ErrorStateWidget(
                    message: err is Failure ? err.message : err.toString(),
                    onRetry: () => ref.invalidate(pickerAssignmentsProvider),
                  ),
                  data: (assignments) {
                    if (assignments.isEmpty) {
                      return const AppCard(
                        child: Text(
                          'You have no assigned pickups yet. Pick an open job from the pool!',
                          style: AppTextStyles.bodyMedium,
                        ),
                      );
                    }

                    return Column(
                      children: [
                        for (final job in assignments.take(5)) ...[
                          AppCard(
                            onTap: () => context.push(
                              AppRoutes.pickerAssignmentDetailsPath(job.id),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        job.donationCode,
                                        style: AppTextStyles.titleMedium,
                                      ),
                                    ),
                                    StatusBadge(status: job.donationStatus),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'Stage: ${job.status.label} • NGO: ${job.ngoName}',
                                  style: AppTextStyles.bodyMedium,
                                ),
                                if (job.pickupAddress != null)
                                  Text(
                                    'Pickup: ${job.pickupAddress}',
                                    style: AppTextStyles.bodySmall,
                                  ),
                                const SizedBox(height: AppDimensions.sm),
                                Align(
                                  alignment: Alignment.centerRight,
                                  child: OutlinedButton.icon(
                                    onPressed: () => context.push(
                                      AppRoutes.pickerAssignmentDetailsPath(
                                        job.id,
                                      ),
                                    ),
                                    icon: const Icon(
                                      Icons.local_shipping_outlined,
                                      size: 16,
                                    ),
                                    label: Text(
                                      job.status == AssignmentStatus.assigned
                                          ? 'Accept & Start Pickup'
                                          : 'Continue Pickup',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: AppDimensions.md),
                        ],
                      ],
                    );
                  },
                ),
              ],
            );

            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: AppBreakpoints.pagePadding(context),
              children: [
                ResponsivePageContainer(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _PickerVerificationBanner(profile: profile),
                      const SizedBox(height: AppDimensions.lg),
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        profile.fullName,
                                        style: AppTextStyles.headlineMedium,
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${profile.city} (${profile.pincode}) • ${profile.mobile}',
                                        style: AppTextStyles.bodyMedium,
                                      ),
                                    ],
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
                            const Divider(height: AppDimensions.xl),
                            SwitchListTile(
                              contentPadding: EdgeInsets.zero,
                              title: const Text(
                                'Available for Assignments',
                                style: AppTextStyles.titleMedium,
                              ),
                              subtitle: Text(
                                profile.isAvailable
                                    ? 'NGOs, Admin, and self-pick pool are enabled for you.'
                                    : 'Marked offline — no new pickups will be assigned.',
                                style: AppTextStyles.bodySmall,
                              ),
                              value: profile.isAvailable,
                              onChanged: _togglingAvailability
                                  ? null
                                  : _toggleAvailability,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      const Text(
                        'Pickup & Delivery Summary',
                        style: AppTextStyles.titleLarge,
                      ),
                      const SizedBox(height: AppDimensions.sm),
                      ResponsiveGrid(
                        spacing: AppDimensions.sm,
                        runSpacing: AppDimensions.sm,
                        tabletColumns: 3,
                        desktopColumns: 3,
                        children: [
                          for (final item in metricItems)
                            _MetricChip(
                              label: item.$1,
                              value: item.$2,
                              icon: item.$3,
                              color: item.$4,
                              onTap: () => context.go(item.$5),
                            ),
                        ],
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      LayoutBuilder(
                        builder: (context, constraints) {
                          final primaryBtn = PrimaryButton(
                            label: 'View Assigned Pickups',
                            icon: Icons.assignment_turned_in_outlined,
                            onPressed: () =>
                                context.push(AppRoutes.pickerAssignments),
                          );
                          final secondaryBtn = OutlinedButton.icon(
                            onPressed: () =>
                                context.push(AppRoutes.pickerRegister),
                            icon: const Icon(Icons.badge_outlined),
                            label: const Text(
                                'Update Profile & Identity Documents'),
                          );
                          if (constraints.maxWidth < AppBreakpoints.tablet) {
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                primaryBtn,
                                const SizedBox(height: AppDimensions.md),
                                secondaryBtn,
                              ],
                            );
                          }
                          return Row(
                            children: [
                              Expanded(child: primaryBtn),
                              const SizedBox(width: AppDimensions.md),
                              Expanded(child: secondaryBtn),
                            ],
                          );
                        },
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      LayoutBuilder(
                        builder: (context, constraints) {
                          if (constraints.maxWidth < AppBreakpoints.desktop) {
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                openPickupsPane,
                                const SizedBox(height: AppDimensions.md),
                                myAssignmentsPane,
                              ],
                            );
                          }
                          return Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(child: openPickupsPane),
                              const SizedBox(width: AppDimensions.xl),
                              Expanded(child: myAssignmentsPane),
                            ],
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ],
            );
            }(),
          ),
        ),
      ],
    );
  }
}

class _PickerVerificationBanner extends StatelessWidget {
  const _PickerVerificationBanner({required this.profile});

  final PickerProfileEntity profile;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, icon, text) = switch (profile.verificationStatus) {
      NgoVerificationStatus.verified => (
          AppColors.successLight,
          AppColors.success,
          Icons.verified_user_rounded,
          'Your picker identity is verified. You can accept and complete assignments.',
        ),
      NgoVerificationStatus.rejected => (
          AppColors.errorLight,
          AppColors.error,
          Icons.cancel_outlined,
          profile.rejectionReason?.isNotEmpty == true
              ? 'Verification rejected: ${profile.rejectionReason}'
              : 'Verification rejected. Please update details and re-upload ID proof.',
        ),
      NgoVerificationStatus.moreInfoRequired => (
          AppColors.infoLight,
          AppColors.info,
          Icons.info_outline_rounded,
          'Additional verification information requested. Please review your documents.',
        ),
      NgoVerificationStatus.pending => (
          AppColors.warningLight,
          AppColors.warning,
          Icons.hourglass_top_rounded,
          'Verification pending admin review. Only verified pickers receive assignments.',
        ),
    };

    return Container(
      padding: const EdgeInsets.all(AppDimensions.md),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: fg.withAlpha(80)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: fg),
          const SizedBox(width: AppDimensions.sm),
          Expanded(
            child: Text(text, style: AppTextStyles.bodySmall.copyWith(color: fg)),
          ),
        ],
      ),
    );
  }
}

class _MetricChip extends StatelessWidget {
  const _MetricChip({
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
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: color, size: 20),
          ),
          const SizedBox(width: AppDimensions.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  value.toString(),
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
