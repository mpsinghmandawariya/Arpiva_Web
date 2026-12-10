import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../authentication/presentation/widgets/auth_mode_switcher.dart';
import '../../../history/presentation/providers/history_provider.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class DonationReviewScreen extends ConsumerWidget {
  const DonationReviewScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final draft = ref.watch(donationFlowProvider);
    final dateText = draft.pickupDate != null
        ? DateFormat.yMMMEd().format(draft.pickupDate!)
        : 'Not selected';

    Future<void> submit() async {
      final created =
          await ref.read(donationFlowProvider.notifier).submitDonation();
      if (created != null && context.mounted) {
        ref.invalidate(donationHistoryProvider);
        context.go(AppRoutes.donationSuccess);
      }
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Review Donation')),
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
                        currentStep: 7,
                        totalSteps: 8,
                        title: 'Review your donation',
                        subtitle:
                            'Verify every detail before submitting. Your donation starts as Pending until the NGO reviews it.',
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      if (draft.errorMessage != null) ...[
                        AuthErrorBanner(message: draft.errorMessage!),
                        const SizedBox(height: AppDimensions.md),
                      ],
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    'Items (${draft.items.length})',
                                    style: AppTextStyles.titleMedium,
                                  ),
                                ),
                                TextButton(
                                  onPressed: () => context.push(AppRoutes.addItem),
                                  child: const Text('Edit'),
                                ),
                              ],
                            ),
                            const Divider(height: AppDimensions.lg),
                            for (final item in draft.items) ...[
                              Padding(
                                padding: const EdgeInsets.only(bottom: AppDimensions.sm),
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(item.itemName,
                                              style: AppTextStyles.labelLarge),
                                          Text(
                                            '${item.categoryName} • Condition: ${item.condition.label}',
                                            style: AppTextStyles.bodySmall,
                                          ),
                                        ],
                                      ),
                                    ),
                                    Text(
                                      '${item.quantity} ${item.unit}',
                                      style: AppTextStyles.titleMedium.copyWith(
                                        color: AppColors.primary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: AppDimensions.md),
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    'Photos (${draft.uploadedPhotos.length})',
                                    style: AppTextStyles.titleMedium,
                                  ),
                                ),
                                TextButton(
                                  onPressed: () => context.push(AppRoutes.imageUpload),
                                  child: const Text('Edit'),
                                ),
                              ],
                            ),
                            const Divider(height: AppDimensions.lg),
                            if (draft.uploadedPhotos.isEmpty)
                              const Text(
                                'No photographs attached.',
                                style: AppTextStyles.bodyMedium,
                              )
                            else
                              Text(
                                draft.uploadedPhotos
                                    .map((p) => p.originalFilename)
                                    .join(', '),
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
                            Row(
                              children: [
                                const Expanded(
                                  child: Text(
                                    'Pickup & NGO Details',
                                    style: AppTextStyles.titleMedium,
                                  ),
                                ),
                                TextButton(
                                  onPressed: () =>
                                      context.push(AppRoutes.ngoSelection),
                                  child: const Text('Change NGO'),
                                ),
                              ],
                            ),
                            const Divider(height: AppDimensions.lg),
                            Text(
                              'Selected NGO: ${draft.selectedNgo?.name ?? 'Not selected'}',
                              style: AppTextStyles.bodyLarge,
                            ),
                            const SizedBox(height: AppDimensions.xs),
                            Text(
                              'Pickup Address: ${draft.selectedAddress?.formattedSummary ?? 'Not selected'}',
                              style: AppTextStyles.bodyMedium,
                            ),
                            const SizedBox(height: AppDimensions.xs),
                            Text(
                              'Preferred Pickup: $dateText • ${draft.pickupTimeSlot ?? ''}',
                              style: AppTextStyles.bodyMedium,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  child: PrimaryButton(
                    label: 'Submit Donation',
                    isLoading: draft.isSubmitting,
                    onPressed: submit,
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
