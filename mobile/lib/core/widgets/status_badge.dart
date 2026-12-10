import 'package:flutter/material.dart';

import '../../shared/enums/donation_status.dart';
import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_text_styles.dart';

/// Visually distinct pill badge displaying a donation lifecycle status.
class StatusBadge extends StatelessWidget {
  const StatusBadge({required this.status, super.key});

  final DonationStatus status;

  @override
  Widget build(BuildContext context) {
    final (bgColor, fgColor) = _colorsFor(status);

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.md,
        vertical: AppDimensions.xs + 1,
      ),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
      ),
      child: Text(
        status.label,
        style: AppTextStyles.labelSmall.copyWith(color: fgColor),
      ),
    );
  }

  (Color, Color) _colorsFor(DonationStatus status) {
    switch (status) {
      case DonationStatus.draft:
        return (AppColors.surfaceVariant, AppColors.textSecondary);
      case DonationStatus.pending:
        return (AppColors.warningLight, AppColors.warning);
      case DonationStatus.accepted:
      case DonationStatus.pickerAssigned:
      case DonationStatus.pickedUp:
      case DonationStatus.inTransit:
        return (AppColors.infoLight, AppColors.info);
      case DonationStatus.delivered:
      case DonationStatus.receiptConfirmed:
        return (AppColors.accentLight, AppColors.accentDark);
      case DonationStatus.distributed:
      case DonationStatus.completed:
        return (AppColors.successLight, AppColors.success);
      case DonationStatus.rejected:
      case DonationStatus.cancelled:
      case DonationStatus.failedPickup:
        return (AppColors.errorLight, AppColors.error);
    }
  }
}
