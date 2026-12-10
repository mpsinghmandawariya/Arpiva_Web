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
import '../../../../shared/enums/donation_status.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

/// Dedicated NGO Pickup & Delivery Coordination screen:
/// displays accepted donations awaiting picker assignment and live collection/delivery progress.
class NgoPickupManagementScreen extends ConsumerStatefulWidget {
  const NgoPickupManagementScreen({super.key});

  @override
  ConsumerState<NgoPickupManagementScreen> createState() =>
      _NgoPickupManagementScreenState();
}

class _NgoPickupManagementScreenState
    extends ConsumerState<NgoPickupManagementScreen> {
  bool _isSubmitting = false;

  Future<void> _assignPicker(NgoIncomingDonationEntity donation) async {
    ref.invalidate(ngoPickersProvider);
    final selected = await showDialog<({NgoPickerEntity picker, String? notes})>(
      context: context,
      builder: (_) => _AssignPickerDialog(
        donationCode: donation.donationCode,
        onManagePickers: () {
          Navigator.of(context).pop();
          context.push(AppRoutes.ngoPickers);
        },
      ),
    );
    if (selected == null || !mounted) return;

    setState(() => _isSubmitting = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).assignPicker(
            donation.id,
            pickerId: selected.picker.id,
            notes: selected.notes,
          );
      ref.invalidate(ngoPickupDonationsProvider);
      ref.invalidate(ngoIncomingDonationsProvider);
      ref.invalidate(ngoDashboardStatsProvider);
      ref.invalidate(ngoPickersProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Assigned ${selected.picker.fullName} to ${donation.donationCode}.',
          ),
        ),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pickupsAsync = ref.watch(ngoPickupDonationsProvider);
    final isVerified =
        ref.watch(myNgoProfileProvider).valueOrNull?.isVerified ?? false;

    if (pickupsAsync.isLoading && !pickupsAsync.hasValue) {
      return const PortalCardListSkeleton(count: 4);
    }

    if (pickupsAsync.hasError && !pickupsAsync.hasValue) {
      return ErrorStateWidget(
        message: pickupsAsync.error.toString(),
        onRetry: () => ref.invalidate(ngoPickupDonationsProvider),
      );
    }

    final donations = pickupsAsync.valueOrNull ?? const [];

    return Column(
      children: [
        if (pickupsAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Padding(
          padding: const EdgeInsets.fromLTRB(
            AppDimensions.screenPadding,
            AppDimensions.sm,
            AppDimensions.screenPadding,
            0,
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${donations.length} active pickup workflow(s)',
                style: AppTextStyles.bodyMedium,
              ),
              FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size(0, 40)),
                onPressed: () => context.push(AppRoutes.ngoPickers),
                icon: const Icon(Icons.groups_rounded, size: 18),
                label: const Text('Pickers Team'),
              ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(ngoPickupDonationsProvider);
              await ref.read(ngoPickupDonationsProvider.future);
            },
            child: donations.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.local_shipping_outlined,
                        title: 'No Active Pickups',
                        subtitle:
                            'Accepted donations awaiting collection or currently in transit will appear here.',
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
                          for (final d in donations)
                            AppCard(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          d.donationCode,
                                          style: AppTextStyles.titleMedium,
                                        ),
                                      ),
                                      StatusBadge(status: d.status),
                                    ],
                                  ),
                                  const SizedBox(height: AppDimensions.xs),
                                  Text(
                                    'Donor: ${d.donorName}'
                                    '${d.donorMobile != null ? ' • ${d.donorMobile}' : ''}',
                                    style: AppTextStyles.bodyMedium,
                                  ),
                                  if (d.pickupAddress != null) ...[
                                    const SizedBox(height: 2),
                                    Text(
                                      'Pickup Address: ${d.pickupAddress}',
                                      style: AppTextStyles.bodySmall,
                                    ),
                                  ],
                                  const SizedBox(height: 2),
                                  Text(
                                    'Scheduled: ${DateFormat.yMMMd().format(d.pickupDate)} • ${d.pickupTimeSlot}',
                                    style: AppTextStyles.bodySmall,
                                  ),
                                  const SizedBox(height: AppDimensions.sm),
                                  if (d.assignedPicker != null)
                                    Container(
                                      width: double.infinity,
                                      padding: const EdgeInsets.all(10),
                                      decoration: BoxDecoration(
                                        color: AppColors.primaryLight,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Text(
                                        'Picker: ${d.assignedPicker!.fullName}'
                                        '${d.assignedPicker!.mobile != null ? ' (${d.assignedPicker!.mobile})' : ''}'
                                        ' • ${d.assignedPicker!.assignmentStatus}',
                                        style: AppTextStyles.labelSmall.copyWith(
                                          color: AppColors.primary,
                                        ),
                                      ),
                                    )
                                  else
                                    Container(
                                      width: double.infinity,
                                      padding: const EdgeInsets.all(10),
                                      decoration: BoxDecoration(
                                        color: AppColors.warningLight,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Text(
                                        'Awaiting picker assignment',
                                        style: AppTextStyles.labelSmall.copyWith(
                                          color: AppColors.warning,
                                        ),
                                      ),
                                    ),
                                  const SizedBox(height: AppDimensions.md),
                                  Row(
                                    children: [
                                      if (isVerified &&
                                          (d.status ==
                                                  DonationStatus.accepted ||
                                              d.status ==
                                                  DonationStatus
                                                      .failedPickup) &&
                                          d.assignedPicker == null)
                                        Expanded(
                                          child: FilledButton.icon(
                                            style: FilledButton.styleFrom(
                                              minimumSize: const Size(0, 42),
                                            ),
                                            onPressed: _isSubmitting
                                                ? null
                                                : () => _assignPicker(d),
                                            icon: const Icon(
                                                Icons.person_add_alt_1_rounded,
                                                size: 18),
                                            label: const Text('Assign Picker'),
                                          ),
                                        ),
                                      if (d.status == DonationStatus.delivered)
                                        Expanded(
                                          child: FilledButton.icon(
                                            style: FilledButton.styleFrom(
                                              minimumSize: const Size(0, 42),
                                            ),
                                            onPressed: () => context
                                                .go(AppRoutes.ngoReceived),
                                            icon: const Icon(
                                                Icons.inventory_2_outlined,
                                                size: 18),
                                            label:
                                                const Text('Confirm Receipt'),
                                          ),
                                        ),
                                      if (d.assignedPicker != null &&
                                          d.status != DonationStatus.delivered)
                                        Expanded(
                                          child: OutlinedButton.icon(
                                            onPressed: () => context.push(
                                              AppRoutes.ngoDonationDetailPath(
                                                  d.id),
                                            ),
                                            icon: const Icon(
                                                Icons.visibility_outlined,
                                                size: 18),
                                            label: const Text('View Progress'),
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
                  ),
          ),
        ),
      ],
    );
  }
}

class _AssignPickerDialog extends ConsumerStatefulWidget {
  const _AssignPickerDialog({
    required this.donationCode,
    required this.onManagePickers,
  });

  final String donationCode;
  final VoidCallback onManagePickers;

  @override
  ConsumerState<_AssignPickerDialog> createState() =>
      _AssignPickerDialogState();
}

class _AssignPickerDialogState extends ConsumerState<_AssignPickerDialog> {
  final _notesCtrl = TextEditingController();
  NgoPickerEntity? _selected;

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final pickersAsync = ref.watch(ngoPickersProvider);

    return AlertDialog(
      title: Text('Assign Picker (${widget.donationCode})'),
      content: SizedBox(
        width: 420,
        child: pickersAsync.when(
          loading: () => const SizedBox(
            height: 120,
            child: Center(child: CircularProgressIndicator()),
          ),
          error: (err, _) => Text(err.toString()),
          data: (pickers) {
            final eligible = pickers
                .where((p) => p.isVerified && p.isActive && p.isAvailable)
                .toList();
            if (eligible.isEmpty) {
              return Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'No verified available pickers found. Add a verified picker in Pickers Team first.',
                    style: AppTextStyles.bodyMedium,
                  ),
                  const SizedBox(height: AppDimensions.md),
                  OutlinedButton.icon(
                    onPressed: widget.onManagePickers,
                    icon: const Icon(Icons.person_add_alt_1_rounded),
                    label: const Text('Go to Pickers Team'),
                  ),
                ],
              );
            }

            _selected ??= eligible.first;
            return SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ...eligible.map(
                    (p) => RadioListTile<NgoPickerEntity>(
                      value: p,
                      groupValue: _selected,
                      onChanged: (v) => setState(() => _selected = v),
                      title: Text(p.fullName),
                      subtitle: Text(
                        '${p.city} (${p.pincode}) • ${p.mobile}',
                      ),
                    ),
                  ),
                  const SizedBox(height: AppDimensions.sm),
                  TextField(
                    controller: _notesCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Pickup Instructions (Optional)',
                      hintText: 'e.g. Call donor 15 mins prior',
                    ),
                    maxLines: 2,
                  ),
                ],
              ),
            );
          },
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          style: FilledButton.styleFrom(minimumSize: const Size(0, 42)),
          onPressed: _selected == null
              ? null
              : () => Navigator.of(context).pop((
                    picker: _selected!,
                    notes: _notesCtrl.text.trim(),
                  )),
          child: const Text('Assign'),
        ),
      ],
    );
  }
}
