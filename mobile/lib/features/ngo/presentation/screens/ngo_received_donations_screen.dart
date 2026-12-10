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
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../../shared/enums/donation_status.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

/// Dedicated NGO Received Donations screen:
/// separates delivered donations awaiting independent NGO receipt confirmation
/// from receipt-confirmed donations ready for distribution.
class NgoReceivedDonationsScreen extends ConsumerStatefulWidget {
  const NgoReceivedDonationsScreen({super.key});

  @override
  ConsumerState<NgoReceivedDonationsScreen> createState() =>
      _NgoReceivedDonationsScreenState();
}

class _NgoReceivedDonationsScreenState
    extends ConsumerState<NgoReceivedDonationsScreen> {
  bool _isMutating = false;

  Future<void> _confirmReceipt(NgoIncomingDonationEntity donation) async {
    final remarks = await ConfirmationDialog.promptText(
      context,
      title: 'Confirm Independent NGO Receipt?',
      subtitle:
          'Verify all donated items in ${donation.donationCode} have physically arrived at your NGO.',
      fieldLabel: 'Receipt Verification Notes (Optional)',
      hintText: 'e.g. Verified item count & condition',
      confirmLabel: 'Confirm Receipt',
      requiredInput: false,
    );
    if (remarks == null || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).confirmReceipt(
            donation.id,
            remarks: remarks.isEmpty ? null : remarks,
          );
      ref.invalidate(ngoReceivedDonationsProvider);
      ref.invalidate(ngoDistributionsProvider);
      ref.invalidate(ngoDashboardStatsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Receipt confirmed for ${donation.donationCode}.'),
        ),
      );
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
    final listAsync = ref.watch(ngoReceivedDonationsProvider);
    final isVerified =
        ref.watch(myNgoProfileProvider).valueOrNull?.isVerified ?? false;

    if (listAsync.isLoading && !listAsync.hasValue) {
      return const PortalCardListSkeleton(count: 4);
    }

    if (listAsync.hasError && !listAsync.hasValue) {
      return ErrorStateWidget(
        message: listAsync.error.toString(),
        onRetry: () => ref.invalidate(ngoReceivedDonationsProvider),
      );
    }

    final donations = listAsync.valueOrNull ?? const [];

    return Column(
      children: [
        if (listAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(ngoReceivedDonationsProvider);
              await ref.read(ngoReceivedDonationsProvider.future);
            },
            child: donations.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.inventory_2_outlined,
                        title: 'No Received Donations Yet',
                        subtitle:
                            'Donations delivered by pickers will appear here for independent NGO receipt confirmation.',
                      ),
                    ],
                  )
                : () {
                    final awaitingConfirmation = donations
                        .where((d) => d.status == DonationStatus.delivered)
                        .toList();
                    final confirmed = donations
                        .where(
                            (d) => d.status == DonationStatus.receiptConfirmed)
                        .toList();

                    return SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: AppBreakpoints.pagePadding(context),
                      child: ResponsivePageContainer(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (awaitingConfirmation.isNotEmpty) ...[
                              const Text(
                                'Awaiting NGO Receipt Confirmation',
                                style: AppTextStyles.titleMedium,
                              ),
                              const SizedBox(height: AppDimensions.sm),
                              ResponsiveGrid(
                                tabletColumns: 2,
                                desktopColumns: 2,
                                children: awaitingConfirmation
                                    .map((d) => _buildCard(
                                          d,
                                          isVerified: isVerified,
                                          awaitingConfirm: true,
                                        ))
                                    .toList(),
                              ),
                              const SizedBox(height: AppDimensions.lg),
                            ],
                            if (confirmed.isNotEmpty) ...[
                              const Text(
                                'Receipt Confirmed (Ready for Distribution)',
                                style: AppTextStyles.titleMedium,
                              ),
                              const SizedBox(height: AppDimensions.sm),
                              ResponsiveGrid(
                                tabletColumns: 2,
                                desktopColumns: 2,
                                children: confirmed
                                    .map((d) => _buildCard(
                                          d,
                                          isVerified: isVerified,
                                          awaitingConfirm: false,
                                        ))
                                    .toList(),
                              ),
                            ],
                          ],
                        ),
                      ),
                    );
                  }(),
          ),
        ),
      ],
    );
  }

  Widget _buildCard(
    NgoIncomingDonationEntity d, {
    required bool isVerified,
    required bool awaitingConfirm,
  }) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(d.donationCode, style: AppTextStyles.titleMedium),
              ),
              StatusBadge(status: d.status),
            ],
          ),
          const SizedBox(height: 4),
          Text('Donor: ${d.donorName}', style: AppTextStyles.bodyMedium),
          Text(
            'Delivery date: ${DateFormat.yMMMd().format(d.pickupDate)}',
            style: AppTextStyles.bodySmall,
          ),
          const SizedBox(height: AppDimensions.sm),
          ...d.items.map(
            (it) => Text(
              '• ${it.itemName}: ${it.quantity} ${it.unit} (${it.condition})',
              style: AppTextStyles.bodyMedium,
            ),
          ),
          const SizedBox(height: AppDimensions.md),
          Row(
            children: [
              Expanded(
                child: awaitingConfirm
                    ? FilledButton.icon(
                        style: FilledButton.styleFrom(
                          minimumSize: const Size(0, 42),
                        ),
                        onPressed: (!isVerified || _isMutating)
                            ? null
                            : () => _confirmReceipt(d),
                        icon: const Icon(Icons.verified_outlined, size: 18),
                        label: const Text('Confirm NGO Receipt'),
                      )
                    : FilledButton.icon(
                        style: FilledButton.styleFrom(
                          minimumSize: const Size(0, 42),
                        ),
                        onPressed: () => context.go(AppRoutes.ngoDistribution),
                        icon: const Icon(Icons.volunteer_activism_outlined,
                            size: 18),
                        label: const Text('Record Distribution'),
                      ),
              ),
              const SizedBox(width: AppDimensions.sm),
              IconButton(
                tooltip: 'View Details',
                onPressed: () =>
                    context.push(AppRoutes.ngoDonationDetailPath(d.id)),
                icon: const Icon(Icons.open_in_new_rounded,
                    color: AppColors.primary),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
