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

/// Screen for verified NGOs to review, accept, or reject incoming donations.
class NgoIncomingDonationsScreen extends ConsumerStatefulWidget {
  const NgoIncomingDonationsScreen({super.key});

  @override
  ConsumerState<NgoIncomingDonationsScreen> createState() =>
      _NgoIncomingDonationsScreenState();
}

class _NgoIncomingDonationsScreenState
    extends ConsumerState<NgoIncomingDonationsScreen> {
  bool _isSubmitting = false;

  static const _filters = [
    ('PENDING', 'Pending'),
    ('ACCEPTED', 'Accepted'),
    ('PICKER_ASSIGNED', 'Picker Assigned'),
    ('DELIVERED', 'Delivered'),
    ('RECEIPT_CONFIRMED', 'Received'),
    ('REJECTED', 'Rejected'),
    ('ALL', 'All'),
  ];

  Future<void> _assignPicker(NgoIncomingDonationEntity donation) async {
    ref.invalidate(ngoPickersProvider);
    final selected = await showDialog<_PickerAssignmentSelection>(
      context: context,
      builder: (_) => _SelectNgoPickerDialog(
        donationCode: donation.donationCode,
        onAddNewPicker: () {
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
      ref.invalidate(ngoIncomingDonationsProvider);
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
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  Future<void> _acceptDonation(NgoIncomingDonationEntity donation) async {
    final remarks = await ConfirmationDialog.promptText(
      context,
      title: 'Accept Donation?',
      subtitle:
          'Confirm acceptance of ${donation.donationCode} from ${donation.donorName}.',
      fieldLabel: 'Remarks (Optional)',
      hintText: 'e.g., Ready to receive at center',
      confirmLabel: 'Accept',
      requiredInput: false,
    );

    if (remarks == null || !mounted) return;

    setState(() => _isSubmitting = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).acceptDonation(
            donation.id,
            remarks: remarks.isEmpty ? null : remarks,
          );
      ref.invalidate(ngoIncomingDonationsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Donation ${donation.donationCode} accepted.')),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  Future<void> _rejectDonation(NgoIncomingDonationEntity donation) async {
    final reason = await ConfirmationDialog.promptText(
      context,
      title: 'Reject Donation?',
      subtitle: 'Provide a clear reason for rejecting ${donation.donationCode}.',
      fieldLabel: 'Rejection Reason',
      hintText: 'e.g., Storage capacity reached for this category',
      confirmLabel: 'Reject',
      destructive: true,
    );

    if (reason == null || !mounted) return;

    setState(() => _isSubmitting = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).rejectDonation(
            donation.id,
            reason: reason,
          );
      ref.invalidate(ngoIncomingDonationsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Donation ${donation.donationCode} rejected.')),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  Future<void> _confirmReceipt(NgoIncomingDonationEntity donation) async {
    final remarks = await ConfirmationDialog.promptText(
      context,
      title: 'Confirm Item Receipt?',
      subtitle:
          'Confirm that your organization independently received ${donation.donationCode}.',
      fieldLabel: 'Receipt Notes (Optional)',
      hintText: 'e.g., All items received in good condition',
      confirmLabel: 'Confirm Receipt',
      requiredInput: false,
    );

    if (remarks == null || !mounted) return;

    setState(() => _isSubmitting = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).confirmReceipt(
            donation.id,
            remarks: remarks.isEmpty ? null : remarks,
          );
      ref.invalidate(ngoIncomingDonationsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Receipt confirmed for ${donation.donationCode}.'),
        ),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final activeFilter = ref.watch(ngoIncomingStatusFilterProvider);
    final profileAsync = ref.watch(myNgoProfileProvider);
    final donationsAsync = ref.watch(ngoIncomingDonationsProvider);
    final isVerifiedNgo = profileAsync.valueOrNull?.isVerified ?? false;

    return ResponsivePageContainer(
      child: Column(
        children: [
          if (donationsAsync.isLoading && donationsAsync.hasValue)
            const LinearProgressIndicator(minHeight: 2),
          SizedBox(
            height: 52,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.screenPadding,
                vertical: AppDimensions.xs,
              ),
              scrollDirection: Axis.horizontal,
              itemCount: _filters.length,
              separatorBuilder: (_, __) =>
                  const SizedBox(width: AppDimensions.sm),
              itemBuilder: (context, index) {
                final (value, label) = _filters[index];
                return ChoiceChip(
                  label: Text(label),
                  selected: activeFilter == value,
                  onSelected: (_) {
                    ref
                        .read(ngoIncomingStatusFilterProvider.notifier)
                        .setStatus(value);
                  },
                );
              },
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(ngoIncomingDonationsProvider);
                await ref.read(ngoIncomingDonationsProvider.future);
              },
              child: (donationsAsync.isLoading && !donationsAsync.hasValue)
                  ? const PortalCardListSkeleton(count: 4)
                  : (donationsAsync.hasError && !donationsAsync.hasValue)
                      ? ErrorStateWidget(
                          message: donationsAsync.error.toString(),
                          onRetry: () =>
                              ref.invalidate(ngoIncomingDonationsProvider),
                        )
                      : () {
                          final donations =
                              donationsAsync.valueOrNull ?? const [];
                          if (donations.isEmpty) {
                            return ListView(
                              padding: const EdgeInsets.all(
                                  AppDimensions.screenPadding),
                              children: const [
                                EmptyStateWidget(
                                  icon: Icons.volunteer_activism_outlined,
                                  title: 'No matching donations',
                                  subtitle:
                                      'Incoming donor submissions for this filter will appear here.',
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
                                for (final donation in donations)
                                  _buildDonationCard(
                                    donation,
                                    isVerifiedNgo: isVerifiedNgo,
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

  Widget _buildDonationCard(
    NgoIncomingDonationEntity donation, {
    required bool isVerifiedNgo,
  }) {
    final isPending = donation.status == DonationStatus.pending;
    final canAssignPicker = donation.status == DonationStatus.accepted ||
        donation.status == DonationStatus.failedPickup;
    final isDelivered = donation.status == DonationStatus.delivered;
    final formattedDate = DateFormat.yMMMd().format(donation.pickupDate);

    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  donation.donationCode,
                  style: AppTextStyles.titleMedium,
                ),
              ),
              StatusBadge(status: donation.status),
            ],
          ),
          const SizedBox(height: AppDimensions.xs),
          Text(
            'Donor: ${donation.donorName}${donation.donorMobile != null ? ' • ${donation.donorMobile}' : ''}',
            style: AppTextStyles.bodyMedium,
          ),
          if (donation.pickupAddress != null) ...[
            const SizedBox(height: 2),
            Text(
              'Pickup: ${donation.pickupAddress}',
              style: AppTextStyles.bodySmall,
            ),
          ],
          const SizedBox(height: 2),
          Text(
            'Preferred slot: $formattedDate (${donation.pickupTimeSlot})',
            style: AppTextStyles.bodySmall,
          ),
          if (donation.assignedPicker != null) ...[
            const SizedBox(height: AppDimensions.xs),
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.sm,
                vertical: 4,
              ),
              decoration: BoxDecoration(
                color: AppColors.primaryLight,
                borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
              ),
              child: Text(
                'Picker: ${donation.assignedPicker!.fullName} (${donation.assignedPicker!.assignmentStatus})',
                style: AppTextStyles.labelSmall.copyWith(
                  color: AppColors.primary,
                ),
              ),
            ),
          ],
          const SizedBox(height: AppDimensions.sm),
          ...donation.items.map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(
                '• ${item.itemName} (${item.quantity} ${item.unit}, ${item.condition})',
                style: AppTextStyles.bodyLarge,
              ),
            ),
          ),
          if (donation.evidenceCount > 0) ...[
            const SizedBox(height: AppDimensions.xs),
            Text(
              '${donation.evidenceCount} item photo(s) attached',
              style: AppTextStyles.bodySmall.copyWith(
                color: AppColors.primary,
              ),
            ),
          ],
          if (isPending) ...[
            const SizedBox(height: AppDimensions.md),
            if (!isVerifiedNgo)
              const Text(
                'Admin verification required before accepting or rejecting donations.',
                style: AppTextStyles.bodySmall,
              )
            else
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed:
                          _isSubmitting ? null : () => _rejectDonation(donation),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.error,
                        side: const BorderSide(
                          color: AppColors.error,
                        ),
                      ),
                      child: const Text('Reject'),
                    ),
                  ),
                  const SizedBox(width: AppDimensions.sm),
                  Expanded(
                    child: FilledButton(
                      onPressed:
                          _isSubmitting ? null : () => _acceptDonation(donation),
                      child: const Text('Accept'),
                    ),
                  ),
                ],
              ),
          ],
          if (canAssignPicker && donation.assignedPicker == null) ...[
            const SizedBox(height: AppDimensions.md),
            if (isVerifiedNgo)
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed:
                      _isSubmitting ? null : () => _assignPicker(donation),
                  icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
                  label: const Text('Assign Picker'),
                ),
              ),
          ],
          if (isDelivered) ...[
            const SizedBox(height: AppDimensions.md),
            if (!isVerifiedNgo)
              const Text(
                'Verified NGO status required to confirm receipt.',
                style: AppTextStyles.bodySmall,
              )
            else
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed:
                      _isSubmitting ? null : () => _confirmReceipt(donation),
                  icon: const Icon(
                    Icons.inventory_2_outlined,
                    size: 18,
                  ),
                  label: const Text('Confirm NGO Receipt'),
                ),
              ),
          ],
          const SizedBox(height: AppDimensions.sm),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              onPressed: () => context.push(
                AppRoutes.ngoDonationDetailPath(donation.id),
              ),
              icon: const Icon(Icons.open_in_new_rounded, size: 16),
              label: const Text('View Details'),
            ),
          ),
        ],
      ),
    );
  }
}

class _PickerAssignmentSelection {
  const _PickerAssignmentSelection({required this.picker, this.notes});
  final NgoPickerEntity picker;
  final String? notes;
}

class _SelectNgoPickerDialog extends ConsumerStatefulWidget {
  const _SelectNgoPickerDialog({
    required this.donationCode,
    required this.onAddNewPicker,
  });

  final String donationCode;
  final VoidCallback onAddNewPicker;

  @override
  ConsumerState<_SelectNgoPickerDialog> createState() =>
      _SelectNgoPickerDialogState();
}

class _SelectNgoPickerDialogState
    extends ConsumerState<_SelectNgoPickerDialog> {
  NgoPickerEntity? _selected;
  final _notesCtrl = TextEditingController();

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final pickersAsync = ref.watch(ngoPickersProvider);

    return AlertDialog(
      title: Text('Assign Picker — ${widget.donationCode}'),
      content: SizedBox(
        width: 460,
        child: pickersAsync.when(
          loading: () => const SizedBox(
            height: 120,
            child: Center(child: CircularProgressIndicator()),
          ),
          error: (err, _) => Text(err.toString()),
          data: (pickers) {
            final available = pickers.where((p) => p.isAvailable).toList();
            if (available.isEmpty) {
              return Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'No verified available pickers right now. Add a new verified picker to your NGO team.',
                    style: AppTextStyles.bodyMedium,
                  ),
                  const SizedBox(height: AppDimensions.md),
                  FilledButton.icon(
                    onPressed: widget.onAddNewPicker,
                    icon: const Icon(Icons.person_add_alt_1_rounded),
                    label: const Text('Add New Picker'),
                  ),
                ],
              );
            }

            return Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DropdownButtonFormField<NgoPickerEntity>(
                  value: _selected ?? available.first,
                  isExpanded: true,
                  decoration: const InputDecoration(
                    labelText: 'Select Verified Picker',
                  ),
                  items: available
                      .map(
                        (p) => DropdownMenuItem(
                          value: p,
                          child: Text('${p.fullName} (${p.city}) • ${p.mobile}'),
                        ),
                      )
                      .toList(),
                  onChanged: (val) => setState(() => _selected = val),
                ),
                const SizedBox(height: AppDimensions.md),
                TextField(
                  controller: _notesCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Assignment Notes (Optional)',
                    hintText: 'e.g., Collect before 4 PM',
                  ),
                ),
                const SizedBox(height: AppDimensions.sm),
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton.icon(
                    onPressed: widget.onAddNewPicker,
                    icon: const Icon(Icons.person_add_alt_1_rounded, size: 16),
                    label: const Text('Or Add Another Picker'),
                  ),
                ),
              ],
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
          onPressed: () {
            final available = ref
                    .read(ngoPickersProvider)
                    .valueOrNull
                    ?.where((p) => p.isAvailable)
                    .toList() ??
                const <NgoPickerEntity>[];
            final chosen = _selected ?? (available.isNotEmpty ? available.first : null);
            if (chosen == null) return;
            Navigator.of(context).pop(
              _PickerAssignmentSelection(
                picker: chosen,
                notes: _notesCtrl.text.trim().isEmpty
                    ? null
                    : _notesCtrl.text.trim(),
              ),
            );
          },
          child: const Text('Assign'),
        ),
      ],
    );
  }
}
