import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_text_styles.dart';

/// Reusable photograph upload slot for item listings and proof submissions.
class ImagePickerField extends StatelessWidget {
  const ImagePickerField({
    required this.onPickFromGallery,
    required this.onPickFromCamera,
    this.imagePath,
    this.onRemove,
    this.label = 'Item Photograph',
    this.errorText,
    super.key,
  });

  final String label;
  final String? imagePath;
  final VoidCallback onPickFromGallery;
  final VoidCallback onPickFromCamera;
  final VoidCallback? onRemove;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final hasImage = imagePath != null && imagePath!.isNotEmpty;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTextStyles.labelLarge),
        const SizedBox(height: AppDimensions.sm),
        Container(
          width: double.infinity,
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            border: Border.all(
              color: errorText != null ? AppColors.error : AppColors.border,
            ),
          ),
          child: hasImage
              ? Stack(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                      child: SizedBox(
                        height: 180,
                        width: double.infinity,
                        child: _buildPreview(imagePath!),
                      ),
                    ),
                    if (onRemove != null)
                      Positioned(
                        top: AppDimensions.sm,
                        right: AppDimensions.sm,
                        child: CircleAvatar(
                          backgroundColor: AppColors.textPrimary.withValues(alpha: 0.75),
                          child: IconButton(
                            tooltip: 'Remove photo',
                            onPressed: onRemove,
                            icon: const Icon(
                              Icons.close_rounded,
                              color: AppColors.textOnPrimary,
                            ),
                          ),
                        ),
                      ),
                  ],
                )
              : Padding(
                  padding: const EdgeInsets.all(AppDimensions.xl),
                  child: Column(
                    children: [
                      const Icon(
                        Icons.add_a_photo_outlined,
                        size: AppDimensions.iconXl,
                        color: AppColors.secondary,
                      ),
                      const SizedBox(height: AppDimensions.sm),
                      const Text(
                        'Upload a clear photo of the item',
                        style: AppTextStyles.bodyMedium,
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: AppDimensions.md),
                      Wrap(
                        spacing: AppDimensions.md,
                        runSpacing: AppDimensions.sm,
                        alignment: WrapAlignment.center,
                        children: [
                          OutlinedButton.icon(
                            onPressed: onPickFromCamera,
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(120, AppDimensions.buttonHeightSm),
                            ),
                            icon: const Icon(Icons.photo_camera_outlined),
                            label: const Text('Camera'),
                          ),
                          OutlinedButton.icon(
                            onPressed: onPickFromGallery,
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(120, AppDimensions.buttonHeightSm),
                            ),
                            icon: const Icon(Icons.photo_library_outlined),
                            label: const Text('Gallery'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
        ),
        if (errorText != null) ...[
          const SizedBox(height: AppDimensions.xs),
          Text(
            errorText!,
            style: AppTextStyles.bodySmall.copyWith(color: AppColors.error),
          ),
        ],
      ],
    );
  }

  Widget _buildPreview(String path) {
    if (kIsWeb || path.startsWith('http')) {
      return Image.network(
        path,
        fit: BoxFit.cover,
        errorBuilder: (context, error, stackTrace) => const Center(child: Icon(Icons.broken_image_outlined)),
      );
    }
    return Image.file(
      File(path),
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) => const Center(child: Icon(Icons.broken_image_outlined)),
    );
  }
}
