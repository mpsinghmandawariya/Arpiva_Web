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
import '../../../../core/widgets/authenticated_image.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../../ngo/domain/entities/ngo_management_entities.dart';
import '../../domain/entities/picker_entities.dart';
import '../providers/picker_provider.dart';

/// Picker My Profile & Identity Documents screen.
class PickerProfileScreen extends ConsumerWidget {
  const PickerProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profileAsync = ref.watch(myPickerProfileProvider);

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
    if (profile == null) {
      return Padding(
        padding: const EdgeInsets.all(AppDimensions.screenPadding),
        child: EmptyStateWidget(
          icon: Icons.badge_outlined,
          title: 'Complete Picker Registration',
          subtitle: 'Register your profile and upload identity documents.',
          actionLabel: 'Register as Picker',
          onAction: () => context.push(AppRoutes.pickerRegister),
        ),
      );
    }

    return Column(
      children: [
        if (profileAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(myPickerProfileProvider);
              await ref.read(myPickerProfileProvider.future);
            },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: AppBreakpoints.pagePadding(context),
              child: ResponsivePageContainer(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(profile.fullName,
                                    style: AppTextStyles.headlineMedium),
                              ),
                              Chip(
                                label: Text(profile.verificationStatus.label),
                                backgroundColor: profile.isVerified
                                    ? AppColors.successLight
                                    : AppColors.warningLight,
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          Text('Mobile: ${profile.mobile}',
                              style: AppTextStyles.bodyLarge),
                          Text(
                            'Address: ${profile.addressLine}, ${profile.city} (${profile.pincode})',
                            style: AppTextStyles.bodyMedium,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          PrimaryButton(
                            label: 'Edit Profile & Upload Identity Documents',
                            icon: Icons.edit_document,
                            onPressed: () =>
                                context.push(AppRoutes.pickerRegister),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppDimensions.lg),
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Submitted Identity Documents',
                              style: AppTextStyles.titleMedium),
                          const SizedBox(height: AppDimensions.sm),
                          if (profile.documents.isEmpty)
                            const Text(
                              'No identity documents uploaded yet.',
                              style: AppTextStyles.bodyMedium,
                            )
                          else
                            ...profile.documents.map(
                              (doc) => ListTile(
                                contentPadding: EdgeInsets.zero,
                                leading: const Icon(Icons.description_outlined,
                                    color: AppColors.primary),
                                title: Text(doc.documentType),
                                subtitle: Text(doc.originalFilename),
                                trailing: Text(
                                  doc.verificationStatus.label,
                                  style: AppTextStyles.labelSmall.copyWith(
                                    color: doc.verificationStatus ==
                                            NgoVerificationStatus.verified
                                        ? AppColors.success
                                        : AppColors.warning,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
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

/// Active Deliveries page showing collected / in-transit / arriving-delivery jobs.
class PickerActiveDeliveriesScreen extends ConsumerWidget {
  const PickerActiveDeliveriesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final jobsAsync = ref.watch(pickerAllMyAssignmentsProvider);

    if (jobsAsync.isLoading && !jobsAsync.hasValue) {
      return const PortalCardListSkeleton(count: 4);
    }
    if (jobsAsync.hasError && !jobsAsync.hasValue) {
      return ErrorStateWidget(
        message: jobsAsync.error is Failure
            ? (jobsAsync.error as Failure).message
            : jobsAsync.error.toString(),
        onRetry: () => ref.invalidate(pickerAllMyAssignmentsProvider),
      );
    }

    const activeStatuses = {
      AssignmentStatus.assigned,
      AssignmentStatus.accepted,
      AssignmentStatus.arrivedPickup,
      AssignmentStatus.pickedUp,
      AssignmentStatus.inTransit,
      AssignmentStatus.arrivedDelivery,
    };
    final activeJobs = (jobsAsync.valueOrNull ?? const [])
        .where((a) => activeStatuses.contains(a.status))
        .toList();

    return Column(
      children: [
        if (jobsAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(pickerAllMyAssignmentsProvider);
              await ref.read(pickerAllMyAssignmentsProvider.future);
            },
            child: activeJobs.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: [
                      EmptyStateWidget(
                        icon: Icons.local_shipping_outlined,
                        title: 'No Active Deliveries',
                        subtitle:
                            'Pick an accepted donation from Assigned Pickups to start pickup & delivery.',
                        actionLabel: 'Browse Assigned & Open Pickups',
                        onAction: () => context.go(AppRoutes.pickerAssignments),
                      ),
                    ],
                  )
                : SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: AppBreakpoints.pagePadding(context),
                    child: ResponsivePageContainer(
                      child: ResponsiveGrid(
                        tabletColumns: 2,
                        desktopColumns: 2,
                        children: [
                          for (final job in activeJobs)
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
                                        child: Text(job.donationCode,
                                            style: AppTextStyles.titleMedium),
                                      ),
                                      StatusBadge(status: job.donationStatus),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    'Stage: ${job.status.label}',
                                    style: AppTextStyles.labelSmall
                                        .copyWith(color: AppColors.primary),
                                  ),
                                  const SizedBox(height: 4),
                                  Text('From Donor: ${job.donorName}',
                                      style: AppTextStyles.bodyMedium),
                                  if (job.pickupAddress != null)
                                    Text('Pickup: ${job.pickupAddress}',
                                        style: AppTextStyles.bodySmall),
                                  const SizedBox(height: 4),
                                  Text('To NGO: ${job.ngoName}',
                                      style: AppTextStyles.bodyMedium),
                                  if (job.ngoAddress != null)
                                    Text('Drop-off: ${job.ngoAddress}',
                                        style: AppTextStyles.bodySmall),
                                  const SizedBox(height: AppDimensions.md),
                                  Align(
                                    alignment: Alignment.centerRight,
                                    child: FilledButton.icon(
                                      style: FilledButton.styleFrom(
                                          minimumSize: const Size(0, 40)),
                                      onPressed: () => context.push(
                                        AppRoutes.pickerAssignmentDetailsPath(
                                            job.id),
                                      ),
                                      icon: const Icon(
                                          Icons.arrow_forward_rounded,
                                          size: 16),
                                      label: const Text('Update Delivery Step'),
                                    ),
                                  ),
                                ],
                              ),
                            ),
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

/// Pickup & Delivery Proof gallery across all Picker assignments.
class PickerProofsScreen extends ConsumerWidget {
  const PickerProofsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final jobsAsync = ref.watch(pickerAllMyAssignmentsProvider);

    if (jobsAsync.isLoading && !jobsAsync.hasValue) {
      return const PortalCardListSkeleton(count: 4);
    }
    if (jobsAsync.hasError && !jobsAsync.hasValue) {
      return ErrorStateWidget(
        message: jobsAsync.error.toString(),
        onRetry: () => ref.invalidate(pickerAllMyAssignmentsProvider),
      );
    }

    final jobsWithProof = (jobsAsync.valueOrNull ?? const [])
        .where((a) => a.evidenceFiles.isNotEmpty)
        .toList();

    return Column(
      children: [
        if (jobsAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(pickerAllMyAssignmentsProvider);
              await ref.read(pickerAllMyAssignmentsProvider.future);
            },
            child: jobsWithProof.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.photo_library_outlined,
                        title: 'No Proofs Uploaded Yet',
                        subtitle:
                            'Pickup and delivery confirmation photos you upload during collection and handover appear here with timestamps.',
                      ),
                    ],
                  )
                : SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: AppBreakpoints.pagePadding(context),
                    child: ResponsivePageContainer(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          for (final job in jobsWithProof) ...[
                            AppCard(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          '${job.donationCode} • ${job.ngoName}',
                                          style: AppTextStyles.titleMedium,
                                        ),
                                      ),
                                      TextButton(
                                        onPressed: () => context.push(
                                          AppRoutes.pickerAssignmentDetailsPath(
                                              job.id),
                                        ),
                                        child: const Text('Open Job'),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: AppDimensions.sm),
                                  Wrap(
                                    spacing: AppDimensions.md,
                                    runSpacing: AppDimensions.md,
                                    children: job.evidenceFiles
                                        .map(
                                          (ev) => Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              AuthenticatedImage(
                                                url: ev.url,
                                                width: 132,
                                                height: 100,
                                                borderRadius:
                                                    BorderRadius.circular(10),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                ev.evidenceType
                                                    .replaceAll('_', ' '),
                                                style: AppTextStyles.labelSmall,
                                              ),
                                            ],
                                          ),
                                        )
                                        .toList(),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: AppDimensions.md),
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

/// Completed & cancelled assignment history page for Picker.
class PickerHistoryScreen extends ConsumerWidget {
  const PickerHistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final jobsAsync = ref.watch(pickerAllMyAssignmentsProvider);

    if (jobsAsync.isLoading && !jobsAsync.hasValue) {
      return const PortalCardListSkeleton(count: 4);
    }
    if (jobsAsync.hasError && !jobsAsync.hasValue) {
      return ErrorStateWidget(
        message: jobsAsync.error.toString(),
        onRetry: () => ref.invalidate(pickerAllMyAssignmentsProvider),
      );
    }

    const doneStatuses = {
      AssignmentStatus.delivered,
      AssignmentStatus.cancelled,
      AssignmentStatus.failed,
    };
    final history = (jobsAsync.valueOrNull ?? const [])
        .where((a) => doneStatuses.contains(a.status))
        .toList();

    return Column(
      children: [
        if (jobsAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(pickerAllMyAssignmentsProvider);
              await ref.read(pickerAllMyAssignmentsProvider.future);
            },
            child: history.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.history_rounded,
                        title: 'No Completed Pickups Yet',
                        subtitle:
                            'Delivered and closed pickup assignments will appear here with proof records.',
                      ),
                    ],
                  )
                : SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: AppBreakpoints.pagePadding(context),
                    child: ResponsivePageContainer(
                      child: ResponsiveGrid(
                        tabletColumns: 2,
                        desktopColumns: 2,
                        children: [
                          for (final job in history)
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
                                        child: Text(job.donationCode,
                                            style: AppTextStyles.titleMedium),
                                      ),
                                      StatusBadge(status: job.donationStatus),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Donor: ${job.donorName} -> NGO: ${job.ngoName}',
                                    style: AppTextStyles.bodyMedium,
                                  ),
                                  Text(
                                    'Date: ${DateFormat.yMMMd().format(job.pickupDate)} • Evidence photos: ${job.evidenceFiles.length}',
                                    style: AppTextStyles.bodySmall,
                                  ),
                                ],
                              ),
                            ),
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

/// Picker Availability & Account Settings page.
class PickerSettingsScreen extends ConsumerStatefulWidget {
  const PickerSettingsScreen({super.key});

  @override
  ConsumerState<PickerSettingsScreen> createState() =>
      _PickerSettingsScreenState();
}

class _PickerSettingsScreenState extends ConsumerState<PickerSettingsScreen> {
  bool _toggling = false;

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final profile = ref.watch(myPickerProfileProvider).valueOrNull;

    return SingleChildScrollView(
      padding: AppBreakpoints.pagePadding(context),
      child: ResponsivePageContainer(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (profile != null)
              AppCard(
                child: SwitchListTile.adaptive(
                  contentPadding: EdgeInsets.zero,
                  value: profile.isAvailable,
                  title: const Text('Available for Assignments',
                      style: AppTextStyles.titleMedium),
                  subtitle: const Text(
                    'Allow Admin and NGOs to assign new donation pickups to you.',
                  ),
                  onChanged: _toggling
                      ? null
                      : (next) async {
                          setState(() => _toggling = true);
                          try {
                            await ref
                                .read(pickerRepositoryProvider)
                                .updateAvailability(next);
                            ref.invalidate(myPickerProfileProvider);
                          } on Failure catch (f) {
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(f.message)),
                              );
                            }
                          } finally {
                            if (mounted) setState(() => _toggling = false);
                          }
                        },
                ),
              ),
            const SizedBox(height: AppDimensions.md),
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Picker Account', style: AppTextStyles.titleMedium),
                  const SizedBox(height: AppDimensions.sm),
                  Text('Name: ${user?.fullName ?? '-'}',
                      style: AppTextStyles.bodyLarge),
                  Text('Email: ${user?.email ?? '-'}',
                      style: AppTextStyles.bodyMedium),
                  const SizedBox(height: AppDimensions.md),
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.logout_rounded,
                        color: AppColors.error),
                    title: const Text('Sign Out',
                        style: TextStyle(color: AppColors.error)),
                    onTap: () async {
                      final ok = await ConfirmationDialog.show(
                        context,
                        title: 'Sign out?',
                        message: 'Sign out of your ARPIVA Picker account?',
                        confirmLabel: 'Sign Out',
                        destructive: true,
                      );
                      if (ok && context.mounted) {
                        await ref.read(authProvider.notifier).logout();
                      }
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
