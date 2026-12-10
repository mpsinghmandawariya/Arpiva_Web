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
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../../shared/enums/donation_status.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

/// Full NGO-side inspection view for a single donation: donor details, items,
/// evidence photos, assigned picker, status timeline, distributions, and actions.
class NgoDonationDetailScreen extends ConsumerStatefulWidget {
  const NgoDonationDetailScreen({
    required this.donationId,
    super.key,
  });

  final String donationId;

  @override
  ConsumerState<NgoDonationDetailScreen> createState() =>
      _NgoDonationDetailScreenState();
}

class _NgoDonationDetailScreenState
    extends ConsumerState<NgoDonationDetailScreen> {
  bool _isMutating = false;

  Future<void> _accept(NgoIncomingDonationEntity donation) async {
    final remarks = await ConfirmationDialog.promptText(
      context,
      title: 'Accept Donation?',
      subtitle: 'Accept ${donation.donationCode} from ${donation.donorName}.',
      fieldLabel: 'Notes (Optional)',
      hintText: 'e.g. Ready to receive this week',
      confirmLabel: 'Accept',
      requiredInput: false,
    );
    if (remarks == null || !mounted) return;
    await _runMutation(() async {
      await ref.read(ngoManagementRepositoryProvider).acceptDonation(
            donation.id,
            remarks: remarks.isEmpty ? null : remarks,
          );
    }, 'Donation accepted.');
  }

  Future<void> _reject(NgoIncomingDonationEntity donation) async {
    final reason = await ConfirmationDialog.promptText(
      context,
      title: 'Reject Donation?',
      subtitle: 'Provide a clear reason for ${donation.donationCode}.',
      fieldLabel: 'Rejection Reason',
      hintText: 'e.g. Storage capacity full',
      confirmLabel: 'Reject',
      destructive: true,
      requiredInput: true,
    );
    if (reason == null || !mounted) return;
    await _runMutation(() async {
      await ref
          .read(ngoManagementRepositoryProvider)
          .rejectDonation(donation.id, reason: reason);
    }, 'Donation rejected.');
  }

  Future<void> _confirmReceipt(NgoIncomingDonationEntity donation) async {
    final remarks = await ConfirmationDialog.promptText(
      context,
      title: 'Confirm Receipt?',
      subtitle: 'Confirm items from ${donation.donationCode} arrived at NGO.',
      fieldLabel: 'Receipt Remarks (Optional)',
      hintText: 'e.g. Verified item quantities',
      confirmLabel: 'Confirm Receipt',
      requiredInput: false,
    );
    if (remarks == null || !mounted) return;
    await _runMutation(() async {
      await ref.read(ngoManagementRepositoryProvider).confirmReceipt(
            donation.id,
            remarks: remarks.isEmpty ? null : remarks,
          );
    }, 'NGO receipt confirmed.');
  }

  Future<void> _runMutation(
    Future<void> Function() action,
    String successMessage,
  ) async {
    setState(() => _isMutating = true);
    try {
      await action();
      ref.invalidate(ngoDonationDetailProvider(widget.donationId));
      ref.invalidate(ngoIncomingDonationsProvider);
      ref.invalidate(ngoDashboardStatsProvider);
      ref.invalidate(ngoDistributionsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(successMessage)));
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final detailAsync = ref.watch(ngoDonationDetailProvider(widget.donationId));
    final isVerifiedNgo =
        ref.watch(myNgoProfileProvider).valueOrNull?.isVerified ?? false;

    if (detailAsync.isLoading && !detailAsync.hasValue) {
      return const PortalCardListSkeleton(count: 2);
    }

    if (detailAsync.hasError && !detailAsync.hasValue) {
      return ErrorStateWidget(
        message: detailAsync.error.toString(),
        onRetry: () =>
            ref.invalidate(ngoDonationDetailProvider(widget.donationId)),
      );
    }

    final donation = detailAsync.valueOrNull;
    if (donation == null) return const SizedBox.shrink();

    return Column(
      children: [
        if (detailAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: SingleChildScrollView(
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
                              child: Text(
                                donation.donationCode,
                                style: AppTextStyles.headlineMedium,
                              ),
                            ),
                            StatusBadge(status: donation.status),
                          ],
                        ),
                        const SizedBox(height: AppDimensions.sm),
                        Text(
                          'Donor: ${donation.donorName}'
                          '${donation.donorMobile != null ? ' • ${donation.donorMobile}' : ''}',
                          style: AppTextStyles.bodyLarge,
                        ),
                        if (donation.pickupAddress != null) ...[
                          const SizedBox(height: 4),
                          Text(
                            'Pickup Address: ${donation.pickupAddress}',
                            style: AppTextStyles.bodyMedium,
                          ),
                        ],
                        const SizedBox(height: 4),
                        Text(
                          'Preferred Slot: ${DateFormat.yMMMd().format(donation.pickupDate)} (${donation.pickupTimeSlot})',
                          style: AppTextStyles.bodyMedium,
                        ),
                        if (donation.description != null &&
                            donation.description!.isNotEmpty) ...[
                          const SizedBox(height: AppDimensions.sm),
                          Text(
                            donation.description!,
                            style: AppTextStyles.bodyMedium,
                          ),
                        ],
                        if (donation.assignedPicker != null) ...[
                          const SizedBox(height: AppDimensions.md),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppColors.primaryLight,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Row(
                              children: [
                                const Icon(
                                  Icons.local_shipping_outlined,
                                  color: AppColors.primary,
                                ),
                                const SizedBox(width: AppDimensions.sm),
                                Expanded(
                                  child: Text(
                                    'Assigned Picker: ${donation.assignedPicker!.fullName}'
                                    '${donation.assignedPicker!.mobile != null ? ' • ${donation.assignedPicker!.mobile}' : ''}'
                                    ' (${donation.assignedPicker!.assignmentStatus})',
                                    style: AppTextStyles.bodyMedium.copyWith(
                                      color: AppColors.primary,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                        if (isVerifiedNgo) ...[
                          const SizedBox(height: AppDimensions.md),
                          Wrap(
                            spacing: AppDimensions.sm,
                            runSpacing: AppDimensions.sm,
                            children: [
                              if (donation.status == DonationStatus.pending) ...[
                                FilledButton(
                                  style: FilledButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                  ),
                                  onPressed: _isMutating
                                      ? null
                                      : () => _accept(donation),
                                  child: const Text('Accept Donation'),
                                ),
                                OutlinedButton(
                                  onPressed: _isMutating
                                      ? null
                                      : () => _reject(donation),
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                    foregroundColor: AppColors.error,
                                    side: const BorderSide(
                                        color: AppColors.error),
                                  ),
                                  child: const Text('Reject'),
                                ),
                              ],
                              if (donation.status == DonationStatus.accepted)
                                FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                  ),
                                  onPressed: () =>
                                      context.push(AppRoutes.ngoPickups),
                                  icon: const Icon(Icons.person_add_outlined,
                                      size: 18),
                                  label: const Text('Assign Picker'),
                                ),
                              if (donation.status == DonationStatus.delivered)
                                FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                  ),
                                  onPressed: _isMutating
                                      ? null
                                      : () => _confirmReceipt(donation),
                                  icon: const Icon(
                                      Icons.inventory_2_outlined,
                                      size: 18),
                                  label: const Text('Confirm NGO Receipt'),
                                ),
                              if (donation.status ==
                                      DonationStatus.receiptConfirmed ||
                                  donation.status ==
                                      DonationStatus.distributed)
                                FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                  ),
                                  onPressed: () =>
                                      context.push(AppRoutes.ngoDistribution),
                                  icon: const Icon(
                                      Icons.volunteer_activism_outlined,
                                      size: 18),
                                  label: const Text('Manage Distribution'),
                                ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: AppDimensions.lg),
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Donated Items',
                            style: AppTextStyles.titleMedium),
                        const SizedBox(height: AppDimensions.sm),
                        ...donation.items.map(
                          (item) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Row(
                              children: [
                                const Icon(Icons.check_circle_outline_rounded,
                                    size: 18, color: AppColors.primary),
                                const SizedBox(width: AppDimensions.sm),
                                Expanded(
                                  child: Text(
                                    '${item.itemName} (${item.categoryName})',
                                    style: AppTextStyles.bodyLarge,
                                  ),
                                ),
                                Text(
                                  '${item.quantity} ${item.unit} • ${item.condition}',
                                  style: AppTextStyles.labelLarge,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (donation.evidenceFiles.isNotEmpty) ...[
                    const SizedBox(height: AppDimensions.lg),
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Photos & Proof Gallery',
                              style: AppTextStyles.titleMedium),
                          const SizedBox(height: AppDimensions.md),
                          Wrap(
                            spacing: AppDimensions.md,
                            runSpacing: AppDimensions.md,
                            children: donation.evidenceFiles
                                .map(
                                  (ev) => Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      AuthenticatedImage(
                                        url: ev.url,
                                        width: 140,
                                        height: 110,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        ev.evidenceType,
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
                  ],
                  if (donation.distributions.isNotEmpty) ...[
                    const SizedBox(height: AppDimensions.lg),
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Distribution History',
                              style: AppTextStyles.titleMedium),
                          const SizedBox(height: AppDimensions.sm),
                          ...donation.distributions.map(
                            (rec) => ListTile(
                              contentPadding: EdgeInsets.zero,
                              leading: const Icon(
                                Icons.volunteer_activism_rounded,
                                color: AppColors.primary,
                              ),
                              title: Text(
                                '${rec.itemName}: ${rec.distributedQuantity} ${rec.unit} distributed (${rec.remainingQuantity} left)',
                              ),
                              subtitle: Text(
                                '${DateFormat.yMMMd().format(rec.distributionDate)}'
                                '${rec.beneficiaryCount != null ? ' • ${rec.beneficiaryCount} beneficiaries' : ''}'
                                '${rec.beneficiarySummary != null ? ' (${rec.beneficiarySummary})' : ''}',
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  if (donation.statusEvents.isNotEmpty) ...[
                    const SizedBox(height: AppDimensions.lg),
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Status Timeline',
                              style: AppTextStyles.titleMedium),
                          const SizedBox(height: AppDimensions.sm),
                          ...donation.statusEvents.map(
                            (ev) => Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Icon(Icons.circle,
                                      size: 10, color: AppColors.primary),
                                  const SizedBox(width: AppDimensions.sm),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          '${ev.status.label}${ev.actorRole != null ? ' • ${ev.actorRole}' : ''}',
                                          style: AppTextStyles.labelLarge,
                                        ),
                                        if (ev.remarks != null &&
                                            ev.remarks!.isNotEmpty)
                                          Text(ev.remarks!,
                                              style: AppTextStyles.bodyMedium),
                                        Text(
                                          DateFormat('dd MMM yyyy, hh:mm a')
                                              .format(ev.createdAt.toLocal()),
                                          style: AppTextStyles.bodySmall,
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
