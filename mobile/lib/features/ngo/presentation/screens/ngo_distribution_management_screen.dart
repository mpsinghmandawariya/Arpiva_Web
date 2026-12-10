import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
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

/// Dedicated NGO Distribution & Utilization Management screen:
/// displays received donations, quantity reconciliation progress,
/// distribution proof upload, partial/full distribution logging, and completion.
class NgoDistributionManagementScreen extends ConsumerStatefulWidget {
  const NgoDistributionManagementScreen({super.key});

  @override
  ConsumerState<NgoDistributionManagementScreen> createState() =>
      _NgoDistributionManagementScreenState();
}

class _NgoDistributionManagementScreenState
    extends ConsumerState<NgoDistributionManagementScreen> {
  bool _isMutating = false;

  Future<void> _uploadProof(NgoDistributionDonationEntity item) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1400,
    );
    if (picked == null || !mounted) return;

    final bytes = await picked.readAsBytes();
    setState(() => _isMutating = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).uploadDistributionProof(
            donationId: item.donation.id,
            filePath: picked.path,
            bytes: bytes,
            filename: picked.name,
          );
      ref.invalidate(ngoDistributionsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Distribution proof uploaded for ${item.donation.donationCode}.',
          ),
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

  Future<void> _openRecordDialog(NgoDistributionDonationEntity entry) async {
    final availableItems =
        entry.itemsSummary.where((i) => i.remainingQuantity > 0).toList();
    if (availableItems.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('All item quantities have already been distributed.'),
        ),
      );
      return;
    }

    final draft = await showDialog<_DistributionDraft>(
      context: context,
      builder: (_) => _RecordDistributionDialog(
        donationCode: entry.donation.donationCode,
        availableItems: availableItems,
      ),
    );
    if (draft == null || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).recordDistribution(
            donationId: entry.donation.id,
            donationItemId: draft.item.id,
            distributedQuantity: draft.quantity,
            beneficiaryCount: draft.beneficiaryCount,
            beneficiarySummary: draft.beneficiarySummary,
            distributionDate: draft.distributionDate,
            remarks: draft.remarks,
            markComplete: draft.markComplete,
          );
      ref.invalidate(ngoDistributionsProvider);
      ref.invalidate(ngoDashboardStatsProvider);
      ref.invalidate(ngoReportsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Recorded distribution of ${draft.quantity} ${draft.item.unit} of ${draft.item.itemName}.',
          ),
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

  Future<void> _completeDonation(NgoDistributionDonationEntity entry) async {
    final remarks = await ConfirmationDialog.promptText(
      context,
      title: 'Complete Donation Lifecycle?',
      subtitle:
          'All quantities in ${entry.donation.donationCode} are reconciled. Mark lifecycle as Completed?',
      fieldLabel: 'Completion Notes (Optional)',
      hintText: 'e.g. All winter blankets distributed in Ward 4',
      confirmLabel: 'Mark Completed',
      requiredInput: false,
    );
    if (remarks == null || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).completeDonation(
            entry.donation.id,
            remarks: remarks.isEmpty ? null : remarks,
          );
      ref.invalidate(ngoDistributionsProvider);
      ref.invalidate(ngoDashboardStatsProvider);
      ref.invalidate(ngoReportsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('${entry.donation.donationCode} marked Completed.'),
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
    final listAsync = ref.watch(ngoDistributionsProvider);
    final isVerified =
        ref.watch(myNgoProfileProvider).valueOrNull?.isVerified ?? false;

    if (listAsync.isLoading && !listAsync.hasValue) {
      return const PortalCardListSkeleton(count: 3);
    }

    if (listAsync.hasError && !listAsync.hasValue) {
      return ErrorStateWidget(
        message: listAsync.error.toString(),
        onRetry: () => ref.invalidate(ngoDistributionsProvider),
      );
    }

    final entries = listAsync.valueOrNull ?? const [];

    return Column(
      children: [
        if (listAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(ngoDistributionsProvider);
              await ref.read(ngoDistributionsProvider.future);
            },
            child: entries.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.volunteer_activism_outlined,
                        title: 'No Donations Ready for Distribution',
                        subtitle:
                            'Confirm independent receipt on delivered donations first, then track utilization and beneficiaries here.',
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
                          for (final entry in entries) ...[
                            _DistributionDonationCard(
                              entry: entry,
                              isVerified: isVerified,
                              isMutating: _isMutating,
                              onUploadProof: () => _uploadProof(entry),
                              onRecordDistribution: () =>
                                  _openRecordDialog(entry),
                              onComplete: () => _completeDonation(entry),
                              onViewDetails: () => context.push(
                                AppRoutes.ngoDonationDetailPath(
                                    entry.donation.id),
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

class _DistributionDonationCard extends StatelessWidget {
  const _DistributionDonationCard({
    required this.entry,
    required this.isVerified,
    required this.isMutating,
    required this.onUploadProof,
    required this.onRecordDistribution,
    required this.onComplete,
    required this.onViewDetails,
  });

  final NgoDistributionDonationEntity entry;
  final bool isVerified;
  final bool isMutating;
  final VoidCallback onUploadProof;
  final VoidCallback onRecordDistribution;
  final VoidCallback onComplete;
  final VoidCallback onViewDetails;

  @override
  Widget build(BuildContext context) {
    final d = entry.donation;
    final hasRemaining = entry.itemsSummary.any((i) => i.remainingQuantity > 0);
    final canComplete = entry.allReconciled &&
        d.status == DonationStatus.distributed &&
        isVerified;

    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(d.donationCode, style: AppTextStyles.titleMedium),
                    Text(
                      'Donor: ${d.donorName} • Evidence photos: ${d.evidenceCount}',
                      style: AppTextStyles.bodySmall,
                    ),
                  ],
                ),
              ),
              StatusBadge(status: d.status),
            ],
          ),
          const SizedBox(height: AppDimensions.md),
          const Text('Item Reconciliation', style: AppTextStyles.labelLarge),
          const SizedBox(height: AppDimensions.xs),
          ...entry.itemsSummary.map((item) {
            final ratio = item.receivedQuantity > 0
                ? item.distributedQuantity / item.receivedQuantity
                : 0.0;
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          '${item.itemName} (${item.categoryName})',
                          style: AppTextStyles.bodyLarge,
                        ),
                      ),
                      Text(
                        '${item.distributedQuantity}/${item.receivedQuantity} ${item.unit} • ${item.remainingQuantity} left',
                        style: AppTextStyles.labelSmall.copyWith(
                          color: item.remainingQuantity == 0
                              ? AppColors.success
                              : AppColors.primary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  LinearProgressIndicator(
                    value: ratio.clamp(0.0, 1.0),
                    minHeight: 7,
                    borderRadius: BorderRadius.circular(4),
                    backgroundColor: AppColors.surfaceVariant,
                    color: item.remainingQuantity == 0
                        ? AppColors.success
                        : AppColors.primary,
                  ),
                ],
              ),
            );
          }),
          if (entry.distributions.isNotEmpty) ...[
            const Divider(),
            const Text('Distribution Logs', style: AppTextStyles.labelLarge),
            const SizedBox(height: AppDimensions.xs),
            ...entry.distributions.map(
              (rec) => Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Text(
                  '• ${DateFormat.yMMMd().format(rec.distributionDate)}: '
                  '${rec.distributedQuantity} ${rec.unit} of ${rec.itemName}'
                  '${rec.beneficiaryCount != null ? ' (${rec.beneficiaryCount} beneficiaries)' : ''}'
                  '${rec.beneficiarySummary != null ? ' — ${rec.beneficiarySummary}' : ''}',
                  style: AppTextStyles.bodySmall,
                ),
              ),
            ),
          ],
          const SizedBox(height: AppDimensions.md),
          Wrap(
            spacing: AppDimensions.sm,
            runSpacing: AppDimensions.sm,
            children: [
              if (isVerified &&
                  d.status != DonationStatus.completed &&
                  hasRemaining)
                FilledButton.icon(
                  style: FilledButton.styleFrom(minimumSize: const Size(0, 42)),
                  onPressed: isMutating ? null : onRecordDistribution,
                  icon: const Icon(Icons.add_task_rounded, size: 18),
                  label: const Text('Record Distribution'),
                ),
              if (isVerified && d.status != DonationStatus.completed)
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 42),
                  ),
                  onPressed: isMutating ? null : onUploadProof,
                  icon: const Icon(Icons.add_a_photo_outlined, size: 18),
                  label: const Text('Upload Proof Photo'),
                ),
              if (canComplete)
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(0, 42),
                    backgroundColor: AppColors.success,
                  ),
                  onPressed: isMutating ? null : onComplete,
                  icon: const Icon(Icons.task_alt_rounded, size: 18),
                  label: const Text('Complete Lifecycle'),
                ),
              TextButton.icon(
                onPressed: onViewDetails,
                icon: const Icon(Icons.open_in_new_rounded, size: 16),
                label: const Text('View Details'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _DistributionDraft {
  const _DistributionDraft({
    required this.item,
    required this.quantity,
    required this.distributionDate,
    this.beneficiaryCount,
    this.beneficiarySummary,
    this.remarks,
    this.markComplete = false,
  });

  final NgoDistributionItemSummary item;
  final int quantity;
  final DateTime distributionDate;
  final int? beneficiaryCount;
  final String? beneficiarySummary;
  final String? remarks;
  final bool markComplete;
}

class _RecordDistributionDialog extends StatefulWidget {
  const _RecordDistributionDialog({
    required this.donationCode,
    required this.availableItems,
  });

  final String donationCode;
  final List<NgoDistributionItemSummary> availableItems;

  @override
  State<_RecordDistributionDialog> createState() =>
      _RecordDistributionDialogState();
}

class _RecordDistributionDialogState extends State<_RecordDistributionDialog> {
  final _formKey = GlobalKey<FormState>();
  late NgoDistributionItemSummary _selectedItem;
  late TextEditingController _qtyCtrl;
  final _beneficiaryCountCtrl = TextEditingController();
  final _beneficiarySummaryCtrl = TextEditingController();
  final _remarksCtrl = TextEditingController();
  DateTime _distDate = DateTime.now();
  bool _markComplete = false;

  @override
  void initState() {
    super.initState();
    _selectedItem = widget.availableItems.first;
    _qtyCtrl =
        TextEditingController(text: '${_selectedItem.remainingQuantity}');
  }

  @override
  void dispose() {
    _qtyCtrl.dispose();
    _beneficiaryCountCtrl.dispose();
    _beneficiarySummaryCtrl.dispose();
    _remarksCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text('Record Distribution (${widget.donationCode})'),
      content: SizedBox(
        width: 440,
        child: Form(
          key: _formKey,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DropdownButtonFormField<NgoDistributionItemSummary>(
                  initialValue: _selectedItem,
                  decoration: const InputDecoration(labelText: 'Item'),
                  items: widget.availableItems
                      .map(
                        (it) => DropdownMenuItem(
                          value: it,
                          child: Text(
                            '${it.itemName} (${it.remainingQuantity} ${it.unit} left)',
                          ),
                        ),
                      )
                      .toList(),
                  onChanged: (v) {
                    if (v != null) {
                      setState(() {
                        _selectedItem = v;
                        _qtyCtrl.text = '${v.remainingQuantity}';
                      });
                    }
                  },
                ),
                const SizedBox(height: AppDimensions.sm),
                TextFormField(
                  controller: _qtyCtrl,
                  keyboardType: TextInputType.number,
                  decoration: InputDecoration(
                    labelText:
                        'Quantity Distributed (max ${_selectedItem.remainingQuantity} ${_selectedItem.unit})',
                  ),
                  validator: (v) {
                    final n = int.tryParse(v ?? '');
                    if (n == null || n < 1) return 'Enter a positive integer';
                    if (n > _selectedItem.remainingQuantity) {
                      return 'Cannot exceed ${_selectedItem.remainingQuantity}';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: AppDimensions.sm),
                TextFormField(
                  controller: _beneficiaryCountCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Beneficiary Count (Optional, anonymized)',
                  ),
                ),
                const SizedBox(height: AppDimensions.sm),
                TextFormField(
                  controller: _beneficiarySummaryCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Beneficiary Group Summary (No PII)',
                    hintText: 'e.g. Primary school students in Block B',
                  ),
                ),
                const SizedBox(height: AppDimensions.sm),
                InkWell(
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: _distDate,
                      firstDate: DateTime(2024),
                      lastDate: DateTime.now().add(const Duration(days: 30)),
                    );
                    if (picked != null && mounted) {
                      setState(() => _distDate = picked);
                    }
                  },
                  child: InputDecorator(
                    decoration: const InputDecoration(
                      labelText: 'Distribution Date',
                    ),
                    child: Text(DateFormat.yMMMd().format(_distDate)),
                  ),
                ),
                const SizedBox(height: AppDimensions.sm),
                TextFormField(
                  controller: _remarksCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Remarks (Optional)',
                  ),
                  maxLines: 2,
                ),
                const SizedBox(height: AppDimensions.sm),
                CheckboxListTile(
                  value: _markComplete,
                  contentPadding: EdgeInsets.zero,
                  title: const Text(
                    'Mark lifecycle Completed if all items are reconciled',
                    style: AppTextStyles.bodySmall,
                  ),
                  onChanged: (v) => setState(() => _markComplete = v ?? false),
                ),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          style: FilledButton.styleFrom(minimumSize: const Size(0, 42)),
          onPressed: () {
            if (!(_formKey.currentState?.validate() ?? false)) return;
            Navigator.of(context).pop(
              _DistributionDraft(
                item: _selectedItem,
                quantity: int.parse(_qtyCtrl.text.trim()),
                beneficiaryCount:
                    int.tryParse(_beneficiaryCountCtrl.text.trim()),
                beneficiarySummary: _beneficiarySummaryCtrl.text.trim(),
                distributionDate: _distDate,
                remarks: _remarksCtrl.text.trim(),
                markComplete: _markComplete,
              ),
            );
          },
          child: const Text('Save Record'),
        ),
      ],
    );
  }
}
