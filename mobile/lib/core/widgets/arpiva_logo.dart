import 'package:flutter/material.dart';

import '../constants/app_constants.dart';
import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_text_styles.dart';

/// Recognizable ARPIVA brand mark and optional wordmark/tagline.
class ArpivaLogo extends StatelessWidget {
  const ArpivaLogo({
    this.size = 56,
    this.showWordmark = true,
    this.showTagline = false,
    this.inverted = false,
    super.key,
  });

  final double size;
  final bool showWordmark;
  final bool showTagline;
  final bool inverted;

  @override
  Widget build(BuildContext context) {
    final badgeBg = inverted ? AppColors.surface : AppColors.primary;
    final markColor = inverted ? AppColors.primary : AppColors.surface;
    final textColor = inverted ? AppColors.textOnPrimary : AppColors.primary;
    final subColor = inverted ? AppColors.primaryLight : AppColors.textSecondary;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: badgeBg,
            borderRadius: BorderRadius.circular(size * 0.28),
            boxShadow: const [
              BoxShadow(
                color: AppColors.shadow,
                blurRadius: 14,
                offset: Offset(0, 6),
              ),
            ],
          ),
          child: Stack(
            alignment: Alignment.center,
            children: [
              Icon(
                Icons.volunteer_activism_rounded,
                size: size * 0.54,
                color: markColor,
              ),
              Positioned(
                top: size * 0.16,
                right: size * 0.16,
                child: Container(
                  width: size * 0.18,
                  height: size * 0.18,
                  decoration: const BoxDecoration(
                    color: AppColors.accent,
                    shape: BoxShape.circle,
                  ),
                ),
              ),
            ],
          ),
        ),
        if (showWordmark) ...[
          const SizedBox(height: AppDimensions.md),
          Text(
            AppConstants.appName,
            style: AppTextStyles.displayLarge.copyWith(
              color: textColor,
              letterSpacing: 1.4,
            ),
          ),
        ],
        if (showTagline) ...[
          const SizedBox(height: AppDimensions.xs),
          Text(
            AppConstants.appTagline,
            style: AppTextStyles.bodyMedium.copyWith(color: subColor),
            textAlign: TextAlign.center,
          ),
        ],
      ],
    );
  }
}
