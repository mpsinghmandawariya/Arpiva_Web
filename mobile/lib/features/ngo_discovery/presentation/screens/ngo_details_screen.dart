import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../providers/ngo_discovery_provider.dart';

class NgoDetailsScreen extends ConsumerWidget {
  const NgoDetailsScreen({required this.ngoId, super.key});

  final String ngoId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ngoAsync = ref.watch(ngoDetailsProvider(ngoId));

    return Scaffold(
      appBar: AppBar(title: const Text('NGO Details')),
      body: SafeArea(
        child: ngoAsync.when(
          loading: () => const LoadingWidget(message: 'Loading NGO profile...'),
          error: (error, _) => ErrorStateWidget(
            message: error is Failure ? error.message : error.toString(),
            onRetry: () => ref.invalidate(ngoDetailsProvider(ngoId)),
          ),
          data: (ngo) => SingleChildScrollView(
            padding: AppBreakpoints.pagePadding(context),
            child: ResponsivePageContainer(
              maxWidth: 1120,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (ngo.isDevelopmentFixture) ...[
                    AppCard(
                      backgroundColor: AppColors.accentLight,
                      borderColor: AppColors.accent,
                      padding: const EdgeInsets.all(AppDimensions.md),
                      child: const Text(
                        'Development Preview Fixture — awaiting Phase 5 backend NGO records.',
                        style: AppTextStyles.bodySmall,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.md),
                  ],
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(
                                ngo.name,
                                style: AppTextStyles.headlineMedium,
                              ),
                            ),
                            const SizedBox(width: AppDimensions.sm),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppDimensions.md,
                                vertical: AppDimensions.xs + 1,
                              ),
                              decoration: BoxDecoration(
                                color: ngo.isVerified
                                    ? AppColors.successLight
                                    : AppColors.surfaceVariant,
                                borderRadius:
                                    BorderRadius.circular(AppDimensions.radiusPill),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    ngo.isVerified
                                        ? Icons.verified_rounded
                                        : Icons.pending_outlined,
                                    size: 15,
                                    color: ngo.isVerified
                                        ? AppColors.success
                                        : AppColors.textSecondary,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    ngo.isVerified ? 'Verified NGO' : 'Unverified',
                                    style: AppTextStyles.labelSmall.copyWith(
                                      color: ngo.isVerified
                                          ? AppColors.success
                                          : AppColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: AppDimensions.sm),
                        Row(
                          children: [
                            const Icon(
                              Icons.location_on_outlined,
                              size: 16,
                              color: AppColors.textSecondary,
                            ),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(ngo.location, style: AppTextStyles.bodyMedium),
                            ),
                          ],
                        ),
                        const SizedBox(height: AppDimensions.md),
                        Text(ngo.description, style: AppTextStyles.bodyLarge),
                      ],
                    ),
                  ),
                  if (ngo.address != null ||
                      ngo.contactEmail != null ||
                      ngo.contactPhone != null) ...[
                    const SizedBox(height: AppDimensions.md),
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Contact & Address', style: AppTextStyles.titleMedium),
                          const SizedBox(height: AppDimensions.sm),
                          if (ngo.address != null)
                            _InfoLine(icon: Icons.place_outlined, text: ngo.address!),
                          if (ngo.contactPhone != null)
                            _InfoLine(icon: Icons.phone_outlined, text: ngo.contactPhone!),
                          if (ngo.contactEmail != null)
                            _InfoLine(icon: Icons.email_outlined, text: ngo.contactEmail!),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: AppDimensions.md),
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Accepted Categories', style: AppTextStyles.titleMedium),
                        const SizedBox(height: AppDimensions.md),
                        if (ngo.acceptedCategories.isEmpty)
                          const Text(
                            'No category preferences published yet.',
                            style: AppTextStyles.bodyMedium,
                          )
                        else
                          Wrap(
                            spacing: AppDimensions.sm,
                            runSpacing: AppDimensions.sm,
                            children: ngo.acceptedCategories
                                .map(
                                  (cat) => Chip(
                                    label: Text(cat),
                                    backgroundColor: AppColors.primaryLight,
                                  ),
                                )
                                .toList(),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppDimensions.md),
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Current Requirements', style: AppTextStyles.titleMedium),
                        const SizedBox(height: AppDimensions.md),
                        if (ngo.requirements.isEmpty)
                          const Text(
                            'No active requirements published yet.',
                            style: AppTextStyles.bodyMedium,
                          )
                        else
                          Column(
                            children: ngo.requirements
                                .map(
                                  (req) => Padding(
                                    padding: const EdgeInsets.only(bottom: AppDimensions.sm),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(req.title,
                                                  style: AppTextStyles.labelLarge),
                                              Text(req.category,
                                                  style: AppTextStyles.bodySmall),
                                            ],
                                          ),
                                        ),
                                        Text(
                                          '${req.remainingQuantity} ${req.unit} needed',
                                          style: AppTextStyles.labelSmall.copyWith(
                                            color: AppColors.primary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                )
                                .toList(),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppDimensions.xl),
                  PrimaryButton(
                    label: 'Donate to this NGO',
                    icon: Icons.volunteer_activism_rounded,
                    onPressed: () => context.go(AppRoutes.donate),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _InfoLine extends StatelessWidget {
  const _InfoLine({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppDimensions.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: AppColors.secondary),
          const SizedBox(width: AppDimensions.sm),
          Expanded(child: Text(text, style: AppTextStyles.bodyMedium)),
        ],
      ),
    );
  }
}
