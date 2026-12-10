import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/authenticated_image.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/donation_timeline.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/secondary_button.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../../shared/enums/donation_status.dart';
import '../../../donation/presentation/providers/donation_flow_provider.dart';
import '../../domain/entities/donation_record_entity.dart';
import '../providers/history_provider.dart';

class DonationDetailsScreen extends ConsumerStatefulWidget {
  const DonationDetailsScreen({required this.donationId, super.key});

  final String donationId;

  @override
  ConsumerState<DonationDetailsScreen> createState() =>
      _DonationDetailsScreenState();
}

class _DonationDetailsScreenState extends ConsumerState<DonationDetailsScreen> {
  bool _isCancelling = false;
  bool _isVerifyingPicker = false;

  Future<void> _cancelPendingDonation() async {
    final confirmed = await ConfirmationDialog.show(
      context,
      title: 'Cancel Pending Donation?',
      message:
          'This pending donation will be cancelled and removed from NGO review.',
      confirmLabel: 'Cancel Donation',
      destructive: true,
    );
    if (!confirmed) return;

    setState(() => _isCancelling = true);
    try {
      await ref
          .read(donationRepositoryProvider)
          .cancelDonation(widget.donationId);
      ref.invalidate(donationHistoryProvider);
      ref.invalidate(donationDetailsProvider(widget.donationId));
      ref.invalidate(donationTrackingProvider(widget.donationId));
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Donation cancelled.')),
      );
      context.pop();
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) {
        setState(() => _isCancelling = false);
      }
    }
  }

  Future<void> _verifyPickerIdentity(AssignedPickerSummary picker) async {
    final notes = await ConfirmationDialog.promptText(
      context,
      title: 'Verify Assigned Picker Identity',
      subtitle:
          'Confirm that ${picker.fullName} (Ref: ${picker.assignmentId.isNotEmpty ? picker.assignmentId.substring(0, 8).toUpperCase() : picker.pickerId.substring(0, 8).toUpperCase()}) arrived and matches their verified ARPIVA profile.',
      fieldLabel: 'Verification Note (Optional)',
      hintText: 'e.g., Checked ID card and mobile number before handoff',
      confirmLabel: 'Verify Picker',
      requiredInput: false,
    );
    if (notes == null || !mounted) return;

    setState(() => _isVerifyingPicker = true);
    try {
      await ref
          .read(historyRemoteDataSourceProvider)
          .verifyAssignedPicker(
            widget.donationId,
            notes: notes.isEmpty ? null : notes,
          );
      ref.invalidate(donationHistoryProvider);
      ref.invalidate(donationDetailsProvider(widget.donationId));
      ref.invalidate(donationTrackingProvider(widget.donationId));
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Picker ${picker.fullName} verified for handoff.'),
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    } finally {
      if (mounted) setState(() => _isVerifyingPicker = false);
    }
  }

  List<DonationTimelineStage> _buildTimelineStages(
    DonationStatus currentStatus,
    List<TrackingTimelineEventEntity> events,
  ) {
    final byStatus = <DonationStatus, TrackingTimelineEventEntity>{};
    for (final ev in events) {
      byStatus[ev.status] = ev;
    }

    final terminalFailure = currentStatus == DonationStatus.rejected ||
        currentStatus == DonationStatus.cancelled ||
        currentStatus == DonationStatus.failedPickup;

    if (terminalFailure) {
      return [
        for (final ev in events)
          DonationTimelineStage(
            status: ev.status,
            isCompleted: true,
            isCurrent: ev.status == currentStatus,
            timestampLabel: DateFormat('dd MMM yyyy, hh:mm a').format(ev.createdAt.toLocal()),
            remarks: ev.remarks,
          ),
      ];
    }

    final currentIdx = DonationTimeline.standardLifecycle.indexOf(currentStatus);
    return [
      for (var i = 0; i < DonationTimeline.standardLifecycle.length; i++)
        BuilderStatusHelper.toStage(
          status: DonationTimeline.standardLifecycle[i],
          index: i,
          currentIndex: currentIdx,
          recorded: byStatus[DonationTimeline.standardLifecycle[i]],
        ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final detailsAsync = ref.watch(donationDetailsProvider(widget.donationId));
    final trackingAsync = ref.watch(donationTrackingProvider(widget.donationId));

    return Scaffold(
      appBar: AppBar(
        title: const Text('Donation Details & Live Tracking'),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: () {
              ref.invalidate(donationDetailsProvider(widget.donationId));
              ref.invalidate(donationTrackingProvider(widget.donationId));
            },
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: SafeArea(
        child: detailsAsync.when(
          loading: () =>
              const LoadingWidget(message: 'Loading donation details...'),
          error: (error, _) => ErrorStateWidget(
            message: error is Failure ? error.message : error.toString(),
            onRetry: () =>
                ref.invalidate(donationDetailsProvider(widget.donationId)),
          ),
          data: (record) {
            final tracking = trackingAsync.valueOrNull;
            final effectiveStatus = tracking?.status ?? record.status;
            final picker = tracking?.assignedPicker ?? record.assignedPicker;
            final dateText = DateFormat.yMMMd().format(record.submittedAt);
            final evidenceFiles = tracking?.evidenceFiles ?? const <TrackingEvidenceEntity>[];
            final timelineStages = _buildTimelineStages(
              effectiveStatus,
              tracking?.statusEvents ?? const [],
            );

            final leftColumn = Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (record.itemImageUrl != null &&
                          record.itemImageUrl!.isNotEmpty) ...[
                        AspectRatio(
                          aspectRatio: 16 / 9,
                          child: record.itemImageUrl!.startsWith('/api/')
                              ? AuthenticatedImage(
                                  url: record.itemImageUrl!,
                                  borderRadius: BorderRadius.circular(
                                    AppDimensions.radiusMd,
                                  ),
                                )
                              : ClipRRect(
                                  borderRadius: BorderRadius.circular(
                                    AppDimensions.radiusMd,
                                  ),
                                  child: Image.network(
                                    record.itemImageUrl!,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Container(
                                      color: AppColors.surfaceVariant,
                                      alignment: Alignment.center,
                                      child: const Icon(
                                        Icons.broken_image_outlined,
                                        size: 40,
                                        color: AppColors.textSecondary,
                                      ),
                                    ),
                                  ),
                                ),
                        ),
                        const SizedBox(height: AppDimensions.lg),
                      ],
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Text(
                              record.itemName,
                              style: AppTextStyles.headlineMedium,
                            ),
                          ),
                          const SizedBox(width: AppDimensions.sm),
                          StatusBadge(status: effectiveStatus),
                        ],
                      ),
                      const SizedBox(height: AppDimensions.sm),
                      Text(
                        'Reference ID: ${record.donationCode}',
                        style: AppTextStyles.bodySmall,
                      ),
                      const Divider(height: AppDimensions.xl),
                      _DetailRow(label: 'Submitted Date', value: dateText),
                      if (record.quantityLabel != null)
                        _DetailRow(
                          label: 'Quantity',
                          value: record.quantityLabel!,
                        ),
                      _DetailRow(
                        label: 'Assigned NGO',
                        value: tracking?.ngoName ??
                            record.ngoName ??
                            'Pending NGO assignment',
                      ),
                      if (record.pickupSummary != null &&
                          record.pickupSummary!.isNotEmpty)
                        _DetailRow(
                          label: 'Pickup Info',
                          value: record.pickupSummary!,
                        ),
                      if (record.evidenceCount > 0 || evidenceFiles.isNotEmpty)
                        _DetailRow(
                          label: 'Photos Uploaded',
                          value:
                              '${evidenceFiles.isNotEmpty ? evidenceFiles.length : record.evidenceCount} file(s)',
                        ),
                      if (picker != null)
                        _DetailRow(
                          label: 'Assigned Collector',
                          value: picker.fullName,
                        )
                      else if (record.pickerName != null)
                        _DetailRow(
                          label: 'Assigned Collector',
                          value: record.pickerName!,
                        ),
                      if (record.description != null &&
                          record.description!.isNotEmpty) ...[
                        const SizedBox(height: AppDimensions.sm),
                        const Text(
                          'Description',
                          style: AppTextStyles.labelSmall,
                        ),
                        const SizedBox(height: 4),
                        Text(record.description!, style: AppTextStyles.bodyMedium),
                      ],
                    ],
                  ),
                ),
                if (effectiveStatus == DonationStatus.pending) ...[
                  const SizedBox(height: AppDimensions.md),
                  SecondaryButton(
                    label: _isCancelling
                        ? 'Cancelling...'
                        : 'Cancel Pending Donation',
                    icon: Icons.cancel_outlined,
                    destructive: true,
                    onPressed: _isCancelling ? null : _cancelPendingDonation,
                  ),
                ],
                if (evidenceFiles.isNotEmpty) ...[
                  const SizedBox(height: AppDimensions.md),
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Chain-of-Custody Evidence Photos',
                          style: AppTextStyles.titleMedium,
                        ),
                        const SizedBox(height: AppDimensions.sm),
                        Wrap(
                          spacing: AppDimensions.sm,
                          runSpacing: AppDimensions.sm,
                          children: evidenceFiles.map((ev) {
                            return SizedBox(
                              width: 140,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  AuthenticatedImage(
                                    url: ev.url,
                                    width: 140,
                                    height: 100,
                                    borderRadius: BorderRadius.circular(
                                      AppDimensions.radiusSm,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    ev.evidenceType.replaceAll('_', ' '),
                                    style: AppTextStyles.labelSmall,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ],
                              ),
                            );
                          }).toList(),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            );

            final rightColumn = Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _PickerVerificationCard(
                  picker: picker,
                  isSubmitting: _isVerifyingPicker,
                  onVerifyPressed: picker == null
                      ? null
                      : () => _verifyPickerIdentity(picker),
                ),
                const SizedBox(height: AppDimensions.md),
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(
                            Icons.timeline_rounded,
                            color: AppColors.primary,
                          ),
                          SizedBox(width: AppDimensions.sm),
                          Text(
                            'Live Donation Timeline',
                            style: AppTextStyles.titleMedium,
                          ),
                        ],
                      ),
                      const SizedBox(height: AppDimensions.md),
                      DonationTimeline(stages: timelineStages),
                    ],
                  ),
                ),
              ],
            );

            return SingleChildScrollView(
              padding: AppBreakpoints.pagePadding(context),
              child: ResponsivePageContainer(
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    if (constraints.maxWidth < AppBreakpoints.desktop) {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          leftColumn,
                          const SizedBox(height: AppDimensions.lg),
                          rightColumn,
                        ],
                      );
                    }
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(flex: 5, child: leftColumn),
                        const SizedBox(width: AppDimensions.xl),
                        Expanded(flex: 6, child: rightColumn),
                      ],
                    );
                  },
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class BuilderStatusHelper {
  static DonationTimelineStage toStage({
    required DonationStatus status,
    required int index,
    required int currentIndex,
    required TrackingTimelineEventEntity? recorded,
  }) {
    final isCompleted = currentIndex >= 0 && index <= currentIndex;
    final isCurrent = index == currentIndex;
    return DonationTimelineStage(
      status: status,
      isCompleted: isCompleted,
      isCurrent: isCurrent,
      timestampLabel: recorded != null
          ? DateFormat('dd MMM yyyy, hh:mm a')
              .format(recorded.createdAt.toLocal())
          : null,
      remarks: recorded?.remarks,
    );
  }
}

class _PickerVerificationCard extends StatelessWidget {
  const _PickerVerificationCard({
    required this.picker,
    required this.isSubmitting,
    required this.onVerifyPressed,
  });

  final AssignedPickerSummary? picker;
  final bool isSubmitting;
  final VoidCallback? onVerifyPressed;

  @override
  Widget build(BuildContext context) {
    if (picker == null) {
      return const AppCard(
        backgroundColor: AppColors.surfaceVariant,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.person_search_outlined, color: AppColors.textSecondary),
            SizedBox(width: AppDimensions.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Picker Verification & Assignment',
                    style: AppTextStyles.titleMedium,
                  ),
                  SizedBox(height: 4),
                  Text(
                    'Once the NGO accepts and a verified picker claims or is assigned to your donation, you can verify their identity and phone details right here.',
                    style: AppTextStyles.bodySmall,
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    final p = picker!;
    final shortCode = p.assignmentId.isNotEmpty
        ? p.assignmentId.substring(0, 8).toUpperCase()
        : (p.pickerId.length >= 8
            ? p.pickerId.substring(0, 8).toUpperCase()
            : p.pickerId.toUpperCase());
    final donorVerified = p.donorVerifiedAt != null;

    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 22,
                backgroundColor: AppColors.primaryLight,
                child: const Icon(Icons.local_shipping_rounded,
                    color: AppColors.primary),
              ),
              const SizedBox(width: AppDimensions.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(p.fullName, style: AppTextStyles.titleMedium),
                    Text(
                      'Pickup Ref: #$shortCode • ${p.assignmentStatus}',
                      style: AppTextStyles.bodySmall,
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.sm + 2,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: p.isVerified
                      ? AppColors.successLight
                      : AppColors.warningLight,
                  borderRadius:
                      BorderRadius.circular(AppDimensions.radiusPill),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      p.isVerified
                          ? Icons.verified_user_rounded
                          : Icons.hourglass_top_rounded,
                      size: 14,
                      color:
                          p.isVerified ? AppColors.success : AppColors.warning,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      p.isVerified ? 'ARPIVA Verified' : 'Pending Verification',
                      style: AppTextStyles.labelSmall.copyWith(
                        color: p.isVerified
                            ? AppColors.success
                            : AppColors.warning,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const Divider(height: AppDimensions.lg),
          if (p.mobile != null && p.mobile!.isNotEmpty)
            _DetailRow(label: 'Picker Mobile', value: p.mobile!),
          if (p.city != null && p.city!.isNotEmpty)
            _DetailRow(label: 'Base City', value: p.city!),
          if (donorVerified) ...[
            const SizedBox(height: AppDimensions.xs),
            Container(
              padding: const EdgeInsets.all(AppDimensions.sm + 2),
              decoration: BoxDecoration(
                color: AppColors.successLight,
                borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
              ),
              child: Row(
                children: [
                  const Icon(Icons.check_circle_rounded,
                      color: AppColors.success, size: 18),
                  const SizedBox(width: AppDimensions.sm),
                  Expanded(
                    child: Text(
                      'Picker identity verified by you on ${DateFormat('dd MMM, hh:mm a').format(p.donorVerifiedAt!.toLocal())}.',
                      style: AppTextStyles.bodySmall.copyWith(
                        color: AppColors.success,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ] else ...[
            const SizedBox(height: AppDimensions.sm),
            PrimaryButton(
              label: 'Verify Picker Identity',
              icon: Icons.verified_outlined,
              isLoading: isSubmitting,
              onPressed: p.isVerified ? onVerifyPressed : null,
            ),
          ],
        ],
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppDimensions.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 130,
            child: Text(label, style: AppTextStyles.bodySmall),
          ),
          Expanded(
            child: Text(value, style: AppTextStyles.bodyLarge),
          ),
        ],
      ),
    );
  }
}
