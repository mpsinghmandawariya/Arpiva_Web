import 'package:flutter/material.dart';

import '../../shared/enums/donation_status.dart';
import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_text_styles.dart';

/// Immutable representation of one recorded or upcoming stage in the donation lifecycle.
class DonationTimelineStage {
  const DonationTimelineStage({
    required this.status,
    required this.isCompleted,
    this.isCurrent = false,
    this.timestampLabel,
    this.remarks,
  });

  final DonationStatus status;
  final bool isCompleted;
  final bool isCurrent;
  final String? timestampLabel;
  final String? remarks;
}

/// 8-stage transparent donation lifecycle timeline.
///
/// Explicitly separates [DonationStatus.delivered] and [DonationStatus.distributed]
/// and never marks future stages as completed.
class DonationTimeline extends StatelessWidget {
  const DonationTimeline({
    required this.stages,
    super.key,
  });

  final List<DonationTimelineStage> stages;

  static const List<DonationStatus> standardLifecycle = [
    DonationStatus.pending,
    DonationStatus.accepted,
    DonationStatus.pickerAssigned,
    DonationStatus.pickedUp,
    DonationStatus.inTransit,
    DonationStatus.delivered,
    DonationStatus.receiptConfirmed,
    DonationStatus.distributed,
    DonationStatus.completed,
  ];

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var i = 0; i < stages.length; i++)
          _TimelineRow(
            stage: stages[i],
            isLast: i == stages.length - 1,
          ),
      ],
    );
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({
    required this.stage,
    required this.isLast,
  });

  final DonationTimelineStage stage;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final activeOrDone = stage.isCompleted || stage.isCurrent;
    final dotColor = stage.isCompleted
        ? AppColors.success
        : stage.isCurrent
            ? AppColors.accentDark
            : AppColors.border;

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 28,
            child: Column(
              children: [
                Container(
                  width: 22,
                  height: 22,
                  decoration: BoxDecoration(
                    color: stage.isCompleted
                        ? AppColors.success
                        : stage.isCurrent
                            ? AppColors.accentLight
                            : AppColors.surface,
                    shape: BoxShape.circle,
                    border: Border.all(color: dotColor, width: 2),
                  ),
                  child: stage.isCompleted
                      ? const Icon(Icons.check, size: 13, color: AppColors.textOnPrimary)
                      : stage.isCurrent
                          ? const Center(
                              child: SizedBox(
                                width: 8,
                                height: 8,
                                child: DecoratedBox(
                                  decoration: BoxDecoration(
                                    color: AppColors.accentDark,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                              ),
                            )
                          : null,
                ),
                if (!isLast)
                  Expanded(
                    child: Container(
                      width: 2,
                      margin: const EdgeInsets.symmetric(vertical: 4),
                      color: stage.isCompleted ? AppColors.success : AppColors.divider,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.md),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : AppDimensions.lg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          stage.status.label,
                          style: AppTextStyles.titleMedium.copyWith(
                            fontSize: 15,
                            color: activeOrDone ? AppColors.textPrimary : AppColors.textMuted,
                          ),
                        ),
                      ),
                      if (stage.timestampLabel != null)
                        Text(
                          stage.timestampLabel!,
                          style: AppTextStyles.bodySmall,
                        ),
                    ],
                  ),
                  if (stage.remarks != null && stage.remarks!.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(stage.remarks!, style: AppTextStyles.bodyMedium),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
