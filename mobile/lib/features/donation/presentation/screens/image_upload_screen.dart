import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/image_picker_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../authentication/presentation/widgets/auth_mode_switcher.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class ImageUploadScreen extends ConsumerStatefulWidget {
  const ImageUploadScreen({super.key});

  @override
  ConsumerState<ImageUploadScreen> createState() => _ImageUploadScreenState();
}

class _ImageUploadScreenState extends ConsumerState<ImageUploadScreen> {
  final _picker = ImagePicker();

  Future<void> _pickAndUpload(ImageSource source, {String? replaceId}) async {
    ref.read(donationFlowProvider.notifier).clearError();
    try {
      final picked = await _picker.pickImage(
        source: source,
        maxWidth: 1600,
        imageQuality: 85,
      );
      if (picked == null) return;
      final bytes = await picked.readAsBytes();
      await ref.read(donationFlowProvider.notifier).uploadPhoto(
            picked.path,
            bytes: bytes,
            filename: picked.name,
            replaceId: replaceId,
          );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not select image: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(donationFlowProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Item Photographs')),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: AppDimensions.maxWizardWidth),
            child: Column(
              children: [
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: [
                      const DonationStepHeader(
                        currentStep: 3,
                        totalSteps: 8,
                        title: 'Add item photographs',
                        subtitle:
                            'Clear photos help NGOs verify item condition (JPEG, PNG, or WEBP up to 5 MB).',
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      if (draft.errorMessage != null) ...[
                        AuthErrorBanner(message: draft.errorMessage!),
                        const SizedBox(height: AppDimensions.md),
                      ],
                      if (draft.isUploading) ...[
                        AppCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Uploading photograph...',
                                  style: AppTextStyles.titleMedium),
                              const SizedBox(height: AppDimensions.sm),
                              LinearProgressIndicator(
                                value: draft.uploadProgress,
                                minHeight: 8,
                                color: AppColors.primary,
                                backgroundColor: AppColors.surfaceVariant,
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: AppDimensions.md),
                      ],
                      ImagePickerField(
                        label: 'Upload Item Photo',
                        onPickFromCamera: () => _pickAndUpload(ImageSource.camera),
                        onPickFromGallery: () => _pickAndUpload(ImageSource.gallery),
                      ),
                      if (draft.uploadedPhotos.isNotEmpty) ...[
                        const SizedBox(height: AppDimensions.sectionSpacing),
                        Text(
                          'Uploaded Photos (${draft.uploadedPhotos.length})',
                          style: AppTextStyles.titleLarge,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        for (final photo in draft.uploadedPhotos) ...[
                          AppCard(
                            child: Row(
                              children: [
                                ClipRRect(
                                  borderRadius:
                                      BorderRadius.circular(AppDimensions.radiusSm),
                                  child: SizedBox(
                                    width: 64,
                                    height: 64,
                                    child: photo.localPath != null
                                        ? (kIsWeb
                                            ? Image.network(
                                                photo.localPath!,
                                                fit: BoxFit.cover,
                                                errorBuilder: (_, __, ___) =>
                                                    Container(
                                                  color: AppColors.primaryLight,
                                                  child: const Icon(
                                                    Icons.image_outlined,
                                                    color: AppColors.primary,
                                                  ),
                                                ),
                                              )
                                            : Image.file(
                                                File(photo.localPath!),
                                                fit: BoxFit.cover,
                                              ))
                                        : Container(
                                            color: AppColors.primaryLight,
                                            child: const Icon(
                                              Icons.image_outlined,
                                              color: AppColors.primary,
                                            ),
                                          ),
                                  ),
                                ),
                                const SizedBox(width: AppDimensions.md),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        photo.originalFilename,
                                        style: AppTextStyles.titleMedium,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                      Text(
                                        '${(photo.fileSize / 1024).round()} KB • Uploaded',
                                        style: AppTextStyles.bodySmall.copyWith(
                                          color: AppColors.success,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                IconButton(
                                  tooltip: 'Replace photo',
                                  onPressed: () => _pickAndUpload(
                                    ImageSource.gallery,
                                    replaceId: photo.id,
                                  ),
                                  icon: const Icon(Icons.swap_horiz_rounded),
                                ),
                                IconButton(
                                  tooltip: 'Remove photo',
                                  onPressed: () => ref
                                      .read(donationFlowProvider.notifier)
                                      .removePhoto(photo.id),
                                  icon: const Icon(
                                    Icons.delete_outline_rounded,
                                    color: AppColors.error,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: AppDimensions.sm),
                        ],
                      ],
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  child: PrimaryButton(
                    label: draft.uploadedPhotos.isEmpty
                        ? 'Skip / Continue without Photos'
                        : 'Continue to Pickup Address',
                    onPressed: draft.isUploading
                        ? null
                        : () => context.push(AppRoutes.addressSelection),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
