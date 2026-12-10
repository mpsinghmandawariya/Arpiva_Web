import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/authenticated_image.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../domain/entities/picker_entities.dart';
import '../providers/picker_provider.dart';

/// Full workflow screen for a Picker to execute pickup & delivery stages
/// including mandatory pickup proof and delivery proof photo uploads.
class PickerAssignmentDetailScreen extends ConsumerStatefulWidget {
  const PickerAssignmentDetailScreen({
    required this.assignmentId,
    super.key,
  });

  final String assignmentId;

  @override
  ConsumerState<PickerAssignmentDetailScreen> createState() =>
      _PickerAssignmentDetailScreenState();
}

class _PickerAssignmentDetailScreenState
    extends ConsumerState<PickerAssignmentDetailScreen> {
  bool _isActing = false;

  Future<void> _runAction(
    Future<void> Function() action,
    String successMessage,
  ) async {
    setState(() => _isActing = true);
    try {
      await action();
      ref.invalidate(pickerAssignmentDetailsProvider(widget.assignmentId));
      ref.invalidate(pickerAssignmentsProvider);
      ref.invalidate(myPickerProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(successMessage)));
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isActing = false);
    }
  }

  Future<void> _uploadProof({required bool isPickup}) async {
    final picker = ImagePicker();
    XFile? selected;
    if (kIsWeb) {
      selected = await picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 1600,
        imageQuality: 85,
      );
    } else {
      final file = await picker.pickImage(source: ImageSource.camera);
      selected = file ?? await picker.pickImage(source: ImageSource.gallery);
    }
    if (selected == null) return;
    final bytes = await selected.readAsBytes();
    final pickedPath = selected.path;
    final pickedName = selected.name;

    await _runAction(
      () async {
        final repo = ref.read(pickerRepositoryProvider);
        if (isPickup) {
          await repo.uploadPickupProof(
            assignmentId: widget.assignmentId,
            filePath: pickedPath,
            bytes: bytes,
            filename: pickedName,
          );
        } else {
          await repo.uploadDeliveryProof(
            assignmentId: widget.assignmentId,
            filePath: pickedPath,
            bytes: bytes,
            filename: pickedName,
          );
        }
      },
      isPickup ? 'Pickup proof photo uploaded.' : 'Delivery proof photo uploaded.',
    );
  }

  Future<void> _failPickup() async {
    final reason = await ConfirmationDialog.promptText(
      context,
      title: 'Report Failed Pickup',
      subtitle: 'Explain why items could not be collected from the donor.',
      fieldLabel: 'Failure Reason',
      hintText: 'e.g., Donor unavailable at pickup address',
      confirmLabel: 'Report Failure',
      destructive: true,
    );
    if (reason == null || !mounted) return;

    await _runAction(
      () => ref
          .read(pickerRepositoryProvider)
          .failPickup(widget.assignmentId, reason: reason),
      'Pickup marked as failed.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final detailsAsync =
        ref.watch(pickerAssignmentDetailsProvider(widget.assignmentId));

    if (detailsAsync.isLoading && !detailsAsync.hasValue) {
      return const PortalCardListSkeleton(count: 2);
    }

    if (detailsAsync.hasError && !detailsAsync.hasValue) {
      return ErrorStateWidget(
        message: detailsAsync.error.toString(),
        onRetry: () => ref
            .invalidate(pickerAssignmentDetailsProvider(widget.assignmentId)),
      );
    }

    final assignment = detailsAsync.valueOrNull;
    if (assignment == null) return const SizedBox.shrink();

    final pickupProofs = assignment.evidenceFiles
        .where((e) => e.evidenceType == 'PICKUP_PROOF')
        .toList();
    final deliveryProofs = assignment.evidenceFiles
        .where((e) => e.evidenceType == 'DELIVERY_PROOF')
        .toList();
    final dateLabel = DateFormat.yMMMd().format(assignment.pickupDate);

          final detailsPane = Column(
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
                            assignment.donationCode,
                            style: AppTextStyles.headlineMedium,
                          ),
                        ),
                        StatusBadge(status: assignment.donationStatus),
                      ],
                    ),
                    const SizedBox(height: AppDimensions.xs),
                    Text(
                      'Job Status: ${assignment.status.label}',
                      style: AppTextStyles.labelLarge.copyWith(
                        color: AppColors.primary,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.sm),
                    Text(
                      'Preferred Slot: $dateLabel (${assignment.pickupTimeSlot})',
                      style: AppTextStyles.bodyMedium,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppDimensions.md),
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Pickup from Donor', style: AppTextStyles.titleMedium),
                    const SizedBox(height: AppDimensions.xs),
                    Text(assignment.donorName, style: AppTextStyles.bodyLarge),
                    if (assignment.donorMobile != null)
                      Text(
                        'Phone: ${assignment.donorMobile}',
                        style: AppTextStyles.bodyMedium,
                      ),
                    if (assignment.pickupAddress != null)
                      Text(
                        'Address: ${assignment.pickupAddress}',
                        style: AppTextStyles.bodySmall,
                      ),
                    const Divider(height: AppDimensions.lg),
                    const Text('Deliver to NGO', style: AppTextStyles.titleMedium),
                    const SizedBox(height: AppDimensions.xs),
                    Text(assignment.ngoName, style: AppTextStyles.bodyLarge),
                    if (assignment.ngoAddress != null)
                      Text(
                        'NGO Address: ${assignment.ngoAddress}',
                        style: AppTextStyles.bodySmall,
                      ),
                    if (assignment.ngoPhone != null)
                      Text(
                        'NGO Contact: ${assignment.ngoPhone}',
                        style: AppTextStyles.bodySmall,
                      ),
                  ],
                ),
              ),
              const SizedBox(height: AppDimensions.md),
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Items to Collect', style: AppTextStyles.titleMedium),
                    const SizedBox(height: AppDimensions.xs),
                    ...assignment.items.map(
                      (item) => Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text(
                          '• ${item.itemName} — ${item.quantity} ${item.unit} (${item.condition})',
                          style: AppTextStyles.bodyMedium,
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.sm),
                    Text(
                      'Pickup proof photos: ${pickupProofs.length} • Delivery proof photos: ${deliveryProofs.length}',
                      style: AppTextStyles.bodySmall.copyWith(
                        color: AppColors.primary,
                      ),
                    ),
                    if (assignment.evidenceFiles.isNotEmpty) ...[
                      const SizedBox(height: AppDimensions.md),
                      Wrap(
                        spacing: AppDimensions.sm,
                        runSpacing: AppDimensions.sm,
                        children: assignment.evidenceFiles.map((ev) {
                          return SizedBox(
                            width: 112,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                AuthenticatedImage(
                                  url: ev.url,
                                  width: 112,
                                  height: 84,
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
                  ],
                ),
              ),
            ],
          );

          final actionsPane = AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Pickup & Delivery Actions',
                  style: AppTextStyles.titleLarge,
                ),
                const SizedBox(height: AppDimensions.xs),
                const Text(
                  'Follow each step below to record collection, upload photo proofs, and complete NGO handover.',
                  style: AppTextStyles.bodySmall,
                ),
                const SizedBox(height: AppDimensions.lg),
                ..._buildActionButtons(assignment, pickupProofs, deliveryProofs),
              ],
            ),
          );

          return Column(
            children: [
              if (detailsAsync.isLoading)
                const LinearProgressIndicator(minHeight: 2),
              Expanded(
                child: ListView(
                  padding: AppBreakpoints.pagePadding(context),
                  children: [
                    ResponsivePageContainer(
                      child: LayoutBuilder(
                        builder: (context, constraints) {
                          if (constraints.maxWidth < AppBreakpoints.desktop) {
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                detailsPane,
                                const SizedBox(height: AppDimensions.lg),
                                actionsPane,
                              ],
                            );
                          }
                          return Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(flex: 6, child: detailsPane),
                              const SizedBox(width: AppDimensions.xl),
                              Expanded(flex: 5, child: actionsPane),
                            ],
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
  }

  List<Widget> _buildActionButtons(
    PickerAssignmentEntity assignment,
    List<AssignmentEvidenceEntity> pickupProofs,
    List<AssignmentEvidenceEntity> deliveryProofs,
  ) {
    final repo = ref.read(pickerRepositoryProvider);
    final widgets = <Widget>[];

    switch (assignment.status) {
      case AssignmentStatus.assigned:
        widgets.add(
          PrimaryButton(
            label: 'Confirm Assignment',
            isLoading: _isActing,
            onPressed: () => _runAction(
              () => repo.confirmAssignment(assignment.id),
              'Assignment confirmed.',
            ),
          ),
        );
      case AssignmentStatus.accepted:
        widgets.addAll([
          PrimaryButton(
            label: 'Arrived at Pickup Address',
            isLoading: _isActing,
            onPressed: () => _runAction(
              () => repo.arrivePickup(assignment.id),
              'Arrival at pickup location recorded.',
            ),
          ),
          const SizedBox(height: AppDimensions.sm),
          OutlinedButton.icon(
            onPressed: _isActing ? null : () => _uploadProof(isPickup: true),
            icon: const Icon(Icons.camera_alt_outlined),
            label: const Text('Upload Pickup Proof Photo'),
          ),
        ]);
      case AssignmentStatus.arrivedPickup:
        widgets.addAll([
          OutlinedButton.icon(
            onPressed: _isActing ? null : () => _uploadProof(isPickup: true),
            icon: const Icon(Icons.camera_alt_outlined),
            label: Text(
              pickupProofs.isEmpty
                  ? 'Upload Pickup Proof Photo (Required)'
                  : 'Add Another Pickup Proof (${pickupProofs.length})',
            ),
          ),
          const SizedBox(height: AppDimensions.sm),
          PrimaryButton(
            label: 'Confirm Items Collected',
            isLoading: _isActing,
            onPressed: () => _runAction(
              () => repo.confirmPickup(assignment.id),
              'Items collected and pickup recorded.',
            ),
          ),
        ]);
      case AssignmentStatus.pickedUp:
        widgets.addAll([
          PrimaryButton(
            label: 'Arrived at NGO for Delivery',
            isLoading: _isActing,
            onPressed: () => _runAction(
              () => repo.arriveDelivery(assignment.id),
              'Arrived at NGO delivery location.',
            ),
          ),
          const SizedBox(height: AppDimensions.sm),
          OutlinedButton(
            onPressed: _isActing
                ? null
                : () => _runAction(
                      () => repo.startTransit(assignment.id),
                      'Marked in transit.',
                    ),
            child: const Text('Mark In Transit'),
          ),
        ]);
      case AssignmentStatus.inTransit:
        widgets.add(
          PrimaryButton(
            label: 'Arrived at NGO for Delivery',
            isLoading: _isActing,
            onPressed: () => _runAction(
              () => repo.arriveDelivery(assignment.id),
              'Arrived at NGO delivery location.',
            ),
          ),
        );
      case AssignmentStatus.arrivedDelivery:
        widgets.addAll([
          OutlinedButton.icon(
            onPressed: _isActing ? null : () => _uploadProof(isPickup: false),
            icon: const Icon(Icons.camera_alt_outlined),
            label: Text(
              deliveryProofs.isEmpty
                  ? 'Upload Delivery Proof Photo (Required)'
                  : 'Add Another Delivery Proof (${deliveryProofs.length})',
            ),
          ),
          const SizedBox(height: AppDimensions.sm),
          PrimaryButton(
            label: 'Confirm Handover to NGO',
            isLoading: _isActing,
            onPressed: () => _runAction(
              () => repo.confirmDelivery(assignment.id),
              'Handover confirmed. NGO notified to confirm receipt.',
            ),
          ),
        ]);
      case AssignmentStatus.delivered:
        widgets.add(
          const AppCard(
            child: Text(
              'Handover complete. Awaiting independent receipt confirmation from the NGO.',
              style: AppTextStyles.bodyMedium,
            ),
          ),
        );
      case AssignmentStatus.cancelled:
      case AssignmentStatus.failed:
        widgets.add(
          AppCard(
            child: Text(
              assignment.cancelReason != null
                  ? 'Closed: ${assignment.cancelReason}'
                  : 'This assignment is closed.',
              style: AppTextStyles.bodyMedium,
            ),
          ),
        );
    }

    if (assignment.status == AssignmentStatus.assigned ||
        assignment.status == AssignmentStatus.accepted ||
        assignment.status == AssignmentStatus.arrivedPickup) {
      widgets.addAll([
        const SizedBox(height: AppDimensions.md),
        TextButton.icon(
          onPressed: _isActing ? null : _failPickup,
          style: TextButton.styleFrom(foregroundColor: AppColors.error),
          icon: const Icon(Icons.report_problem_outlined),
          label: const Text('Report Failed Pickup'),
        ),
      ]);
    }

    return widgets;
  }
}
