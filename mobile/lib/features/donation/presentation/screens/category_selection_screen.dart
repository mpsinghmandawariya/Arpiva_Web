import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class CategorySelectionScreen extends ConsumerWidget {
  const CategorySelectionScreen({super.key});

  IconData _iconFor(String name) {
    switch (name.toLowerCase()) {
      case 'clothes':
        return Icons.checkroom_rounded;
      case 'food':
        return Icons.restaurant_rounded;
      case 'books':
        return Icons.menu_book_rounded;
      case 'stationery':
        return Icons.edit_note_rounded;
      case 'toys':
        return Icons.toys_outlined;
      case 'daily-use essentials':
        return Icons.soap_outlined;
      case 'household items':
        return Icons.chair_outlined;
      case 'educational materials':
        return Icons.school_outlined;
      default:
        return Icons.category_outlined;
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categoriesAsync = ref.watch(donationCategoriesProvider);
    final draft = ref.watch(donationFlowProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Donate Items')),
      body: SafeArea(
        child: ResponsivePageContainer(
          maxWidth: AppDimensions.maxWizardWidth,
          child: Column(
              children: [
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: [
                      const DonationStepHeader(
                        currentStep: 1,
                        totalSteps: 8,
                        title: 'Select a category',
                        subtitle:
                            'Choose the primary category for the item you want to donate.',
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      categoriesAsync.when(
                        loading: () => const LoadingWidget(
                          message: 'Loading categories...',
                        ),
                        error: (error, _) => ErrorStateWidget(
                          message: error is Failure
                              ? error.message
                              : error.toString(),
                          onRetry: () =>
                              ref.invalidate(donationCategoriesProvider),
                        ),
                        data: (categories) {
                          if (categories.isEmpty) {
                            return const EmptyStateWidget(
                              title: 'No Categories Available',
                              subtitle:
                                  'Donation categories have not been seeded on the backend yet.',
                            );
                          }

                          return ResponsiveGrid(
                            tabletColumns: 2,
                            desktopColumns: 2,
                            children: [
                              for (final cat in categories)
                                AppCard(
                                  onTap: () => ref
                                      .read(donationFlowProvider.notifier)
                                      .selectCategory(cat),
                                  borderColor:
                                      draft.selectedCategory?.id == cat.id
                                          ? AppColors.primary
                                          : AppColors.border,
                                  backgroundColor:
                                      draft.selectedCategory?.id == cat.id
                                          ? AppColors.primaryLight
                                              .withValues(alpha: 0.4)
                                          : AppColors.surface,
                                  child: Row(
                                    children: [
                                      CircleAvatar(
                                        backgroundColor: AppColors.primaryLight,
                                        child: Icon(
                                          _iconFor(cat.name),
                                          color: AppColors.primary,
                                        ),
                                      ),
                                      const SizedBox(width: AppDimensions.md),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              cat.name,
                                              style: AppTextStyles.titleMedium,
                                            ),
                                            if (cat.description.isNotEmpty)
                                              Text(
                                                cat.description,
                                                style: AppTextStyles.bodySmall,
                                              ),
                                          ],
                                        ),
                                      ),
                                      if (draft.selectedCategory?.id == cat.id)
                                        const Icon(
                                          Icons.check_circle_rounded,
                                          color: AppColors.primary,
                                        ),
                                    ],
                                  ),
                                ),
                            ],
                          );
                        },
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  child: PrimaryButton(
                    label: 'Continue to Item Details',
                    onPressed: draft.selectedCategory == null
                        ? null
                        : () => context.push(AppRoutes.addItem),
                  ),
                ),
              ],
            ),
        ),
      ),
    );
  }
}
