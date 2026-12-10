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
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../providers/picker_provider.dart';

/// Lists available open pickups to pick, plus assigned, in-progress, delivered,
/// and completed pickup jobs for the picker inside [PickerPortalShell].
class PickerAssignmentsScreen extends ConsumerStatefulWidget {
  const PickerAssignmentsScreen({super.key});

  static const _filters = [
    ('OPEN', 'Available to Pick'),
    ('ALL', 'All My Jobs'),
    ('ASSIGNED', 'New'),
    ('ACCEPTED', 'Accepted'),
    ('PICKED_UP', 'Picked Up'),
    ('DELIVERED', 'Delivered'),
    ('CANCELLED', 'Cancelled'),
  ];

  @override
  ConsumerState<PickerAssignmentsScreen> createState() =>
      _PickerAssignmentsScreenState();
}

class _PickerAssignmentsScreenState
    extends ConsumerState<PickerAssignmentsScreen> {
  String? _pickingDonationId;

  Future<void> _pickDonation(String donationId, String donationCode) async {
    setState(() => _pickingDonationId = donationId);
    try {
      final created = await ref
          .read(pickerRepositoryProvider)
          .pickDonation(donationId);
      ref.invalidate(pickerAvailableDonationsProvider);
      ref.invalidate(pickerAssignmentsProvider);
      ref.invalidate(pickerAllMyAssignmentsProvider);
      ref.invalidate(myPickerProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Picked job $donationCode.')),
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
    final activeFilter = ref.watch(pickerAssignmentFilterProvider);
    final isOpenPool = activeFilter == 'OPEN';
    final assignmentsAsync = ref.watch(pickerAssignmentsProvider);
    final availableAsync = ref.watch(pickerAvailableDonationsProvider);

    return ResponsivePageContainer(
      child: Column(
        children: [
          if ((isOpenPool &&
                  availableAsync.isLoading &&
                  availableAsync.hasValue) ||
              (!isOpenPool &&
                  assignmentsAsync.isLoading &&
                  assignmentsAsync.hasValue))
            const LinearProgressIndicator(minHeight: 2),
          SizedBox(
            height: 54,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.screenPadding,
                vertical: AppDimensions.xs,
              ),
              scrollDirection: Axis.horizontal,
              itemCount: PickerAssignmentsScreen._filters.length,
              separatorBuilder: (_, __) =>
                  const SizedBox(width: AppDimensions.sm),
              itemBuilder: (context, index) {
                final (value, label) = PickerAssignmentsScreen._filters[index];
                return ChoiceChip(
                  label: Text(label),
                  selected: activeFilter == value,
                  onSelected: (_) {
                    ref
                        .read(pickerAssignmentFilterProvider.notifier)
                        .setFilter(value);
                  },
                );
              },
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                if (isOpenPool) {
                  ref.invalidate(pickerAvailableDonationsProvider);
                  await ref.read(pickerAvailableDonationsProvider.future);
                } else {
                  ref.invalidate(pickerAssignmentsProvider);
                  await ref.read(pickerAssignmentsProvider.future);
                }
              },
              child: isOpenPool
                  ? (availableAsync.isLoading && !availableAsync.hasValue)
                      ? const PortalCardListSkeleton(count: 4)
                      : (availableAsync.hasError && !availableAsync.hasValue)
                          ? ErrorStateWidget(
                              message: availableAsync.error is Failure
                                  ? (availableAsync.error as Failure).message
                                  : availableAsync.error.toString(),
                              onRetry: () => ref
                                  .invalidate(pickerAvailableDonationsProvider),
                            )
                          : () {
                              final openJobs =
                                  availableAsync.valueOrNull ?? const [];
                              if (openJobs.isEmpty) {
                                return ListView(
                                  padding: AppBreakpoints.pagePadding(context),
                                  children: const [
                                    EmptyStateWidget(
                                      icon: Icons.pan_tool_alt_outlined,
                                      title:
                                          'No open donations waiting for pickup',
                                      subtitle:
                                          'Accepted NGO donations awaiting a picker will appear here so you can pick them directly.',
                                    ),
                                  ],
                                );
                              }

                              return SingleChildScrollView(
                                physics: const AlwaysScrollableScrollPhysics(),
                                padding: AppBreakpoints.pagePadding(context),
                                child: ResponsiveGrid(
                                  tabletColumns: 2,
                                  desktopColumns: 2,
                                  children: [
                                    for (final job in openJobs)
                                      AppCard(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Row(
                                              children: [
                                                Expanded(
                                                  child: Text(
                                                    job.donationCode,
                                                    style:
                                                        AppTextStyles.titleMedium,
                                                  ),
                                                ),
                                                StatusBadge(status: job.status),
                                              ],
                                            ),
                                            const SizedBox(
                                                height: AppDimensions.xs),
                                            Text(
                                              'Donor: ${job.donorName} -> NGO: ${job.ngoName}',
                                              style: AppTextStyles.bodyMedium,
                                            ),
                                            if (job.pickupAddress != null) ...[
                                              const SizedBox(height: 2),
                                              Text(
                                                'Pickup: ${job.pickupAddress}',
                                                style: AppTextStyles.bodySmall,
                                              ),
                                            ],
                                            const SizedBox(height: 2),
                                            Text(
                                              'Slot: ${DateFormat.yMMMd().format(job.pickupDate)} (${job.pickupTimeSlot})',
                                              style: AppTextStyles.bodySmall,
                                            ),
                                            const SizedBox(
                                                height: AppDimensions.md),
                                            SizedBox(
                                              width: double.infinity,
                                              child: FilledButton.icon(
                                                onPressed:
                                                    _pickingDonationId != null
                                                        ? null
                                                        : () => _pickDonation(
                                                            job.donationId,
                                                            job.donationCode),
                                                icon: const Icon(
                                                  Icons.pan_tool_alt_rounded,
                                                  size: 18,
                                                ),
                                                label: Text(
                                                  _pickingDonationId ==
                                                          job.donationId
                                                      ? 'Picking...'
                                                      : 'Pick This Job',
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                  ],
                                ),
                              );
                            }()
                  : (assignmentsAsync.isLoading && !assignmentsAsync.hasValue)
                      ? const PortalCardListSkeleton(count: 4)
                      : (assignmentsAsync.hasError &&
                              !assignmentsAsync.hasValue)
                          ? ErrorStateWidget(
                              message: assignmentsAsync.error is Failure
                                  ? (assignmentsAsync.error as Failure).message
                                  : assignmentsAsync.error.toString(),
                              onRetry: () =>
                                  ref.invalidate(pickerAssignmentsProvider),
                            )
                          : () {
                              final assignments =
                                  assignmentsAsync.valueOrNull ?? const [];
                              if (assignments.isEmpty) {
                                return ListView(
                                  padding: AppBreakpoints.pagePadding(context),
                                  children: const [
                                    EmptyStateWidget(
                                      icon: Icons.local_shipping_outlined,
                                      title: 'No pickup assignments',
                                      subtitle:
                                          'Switch to "Available to Pick" to claim an open donation, or wait for NGO/Admin assignment.',
                                    ),
                                  ],
                                );
                              }

                              return SingleChildScrollView(
                                physics: const AlwaysScrollableScrollPhysics(),
                                padding: AppBreakpoints.pagePadding(context),
                                child: ResponsiveGrid(
                                  tabletColumns: 2,
                                  desktopColumns: 2,
                                  children: [
                                    for (final job in assignments)
                                      AppCard(
                                        onTap: () => context.push(
                                          AppRoutes.pickerAssignmentDetailsPath(
                                            job.id,
                                          ),
                                        ),
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Row(
                                              children: [
                                                Expanded(
                                                  child: Text(
                                                    job.donationCode,
                                                    style:
                                                        AppTextStyles.titleMedium,
                                                  ),
                                                ),
                                                StatusBadge(
                                                  status: job.donationStatus,
                                                ),
                                              ],
                                            ),
                                            const SizedBox(
                                                height: AppDimensions.xs),
                                            Text(
                                              'Assignment: ${job.status.label}',
                                              style: AppTextStyles.labelSmall
                                                  .copyWith(
                                                color: AppColors.primary,
                                              ),
                                            ),
                                            const SizedBox(
                                                height: AppDimensions.xs),
                                            Text(
                                              'Donor: ${job.donorName} -> NGO: ${job.ngoName}',
                                              style: AppTextStyles.bodyMedium,
                                            ),
                                            if (job.pickupAddress != null) ...[
                                              const SizedBox(height: 2),
                                              Text(
                                                'Pickup: ${job.pickupAddress}',
                                                style: AppTextStyles.bodySmall,
                                              ),
                                            ],
                                            const SizedBox(height: 2),
                                            Text(
                                              'Slot: ${DateFormat.yMMMd().format(job.pickupDate)} (${job.pickupTimeSlot})',
                                              style: AppTextStyles.bodySmall,
                                            ),
                                            const SizedBox(
                                                height: AppDimensions.md),
                                            Align(
                                              alignment: Alignment.centerRight,
                                              child: OutlinedButton.icon(
                                                onPressed: () => context.push(
                                                  AppRoutes
                                                      .pickerAssignmentDetailsPath(
                                                    job.id,
                                                  ),
                                                ),
                                                icon: const Icon(
                                                  Icons.arrow_forward_rounded,
                                                  size: 16,
                                                ),
                                                label: const Text(
                                                    'Open Pickup Flow'),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                  ],
                                ),
                              );
                            }(),
            ),
          ),
        ],
      ),
    );
  }
}
