import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_text_styles.dart';
import 'app_card.dart';

/// Reusable discovery card for Explore item listings and NGO item needs.
class DonationItemCard extends StatelessWidget {
  const DonationItemCard({
    required this.title,
    required this.description,
    required this.category,
    required this.ngoName,
    required this.onActionPressed,
    this.imageUrl,
    this.quantityLabel,
    this.isNgoVerified = false,
    this.actionLabel = 'Donate',
    this.onTap,
    super.key,
  });

  final String title;
  final String description;
  final String category;
  final String ngoName;
  final String? imageUrl;
  final String? quantityLabel;
  final bool isNgoVerified;
  final String actionLabel;
  final VoidCallback onActionPressed;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: onTap,
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: const BorderRadius.vertical(
              top: Radius.circular(AppDimensions.radiusLg),
            ),
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: _ItemImage(imageUrl: imageUrl),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(AppDimensions.lg),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  width: double.infinity,
                  child: Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: AppDimensions.sm,
                    runSpacing: AppDimensions.xs,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppDimensions.sm + 2,
                          vertical: AppDimensions.xs,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.primaryLight,
                          borderRadius:
                              BorderRadius.circular(AppDimensions.radiusPill),
                        ),
                        child: Text(
                          category,
                          style: AppTextStyles.labelSmall
                              .copyWith(color: AppColors.primary),
                        ),
                      ),
                      if (quantityLabel != null)
                        Text(
                          quantityLabel!,
                          style: AppTextStyles.labelSmall
                              .copyWith(color: AppColors.secondary),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: AppDimensions.sm),
                Text(
                  title,
                  style: AppTextStyles.titleMedium,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: AppDimensions.xs),
                Text(
                  description,
                  style: AppTextStyles.bodyMedium,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: AppDimensions.md),
                Row(
                  children: [
                    Expanded(
                      child: Row(
                        children: [
                          const Icon(
                            Icons.apartment_rounded,
                            size: AppDimensions.iconSm,
                            color: AppColors.textSecondary,
                          ),
                          const SizedBox(width: AppDimensions.xs),
                          Flexible(
                            child: Text(
                              ngoName,
                              style: AppTextStyles.bodySmall,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          if (isNgoVerified) ...[
                            const SizedBox(width: AppDimensions.xs),
                            const Icon(
                              Icons.verified_rounded,
                              size: AppDimensions.iconSm,
                              color: AppColors.success,
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: AppDimensions.md),
                    FilledButton(
                      onPressed: onActionPressed,
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(96, AppDimensions.buttonHeightSm),
                        padding: const EdgeInsets.symmetric(horizontal: AppDimensions.lg),
                      ),
                      child: Text(actionLabel),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ItemImage extends StatelessWidget {
  const _ItemImage({this.imageUrl});

  final String? imageUrl;

  @override
  Widget build(BuildContext context) {
    if (imageUrl == null || imageUrl!.isEmpty) {
      return const _ImageFallback();
    }

    return Image.network(
      imageUrl!,
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) => const _ImageFallback(),
      loadingBuilder: (context, child, loadingProgress) {
        if (loadingProgress == null) return child;
        return Container(
          color: AppColors.surfaceVariant,
          alignment: Alignment.center,
          child: const CircularProgressIndicator(strokeWidth: 2),
        );
      },
    );
  }
}

class _ImageFallback extends StatelessWidget {
  const _ImageFallback();

  @override
  Widget build(BuildContext context) {
    return Container(
      color: AppColors.surfaceVariant,
      alignment: Alignment.center,
      child: const Icon(
        Icons.inventory_2_outlined,
        size: AppDimensions.iconXl,
        color: AppColors.secondary,
      ),
    );
  }
}
