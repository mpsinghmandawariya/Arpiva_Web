import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../history/presentation/providers/history_provider.dart';

import '../providers/donation_flow_provider.dart';

/// Donate landing screen preserving the three-choice structure from Sketch 1.
class DonateLandingScreen extends ConsumerWidget {
  const DonateLandingScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final historyAsync = ref.watch(donationHistoryProvider);
    final totalDonatedCount = historyAsync.maybeWhen(
      data: (items) => items.length,
      orElse: () => 0,
    );

    return Scaffold(
      appBar: AppBar(title: const Text('Donate')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: AppBreakpoints.pagePadding(context),
          child: ResponsivePageContainer(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Choose how you want to help',
                  style: AppTextStyles.headlineMedium,
                ),
                const SizedBox(height: AppDimensions.xs),
                const Text(
                  'Donate reusable items directly to verified NGOs or discover causes near you.',
                  style: AppTextStyles.bodyMedium,
                ),
                const SizedBox(height: AppDimensions.sectionSpacing),
                ResponsiveGrid(
                  tabletColumns: 2,
                  desktopColumns: 3,
                  children: [
                    _DonateOptionCard(
                      icon: Icons.inventory_2_outlined,
                      iconBg: AppColors.primaryLight,
                      iconColor: AppColors.primary,
                      title: 'Donate Items',
                      subtitle:
                          'List clothes, books, food, stationery, toys, or household essentials for pickup.',
                      badgeLabel: 'Start Now',
                      onTap: () {
                        ref.read(donationFlowProvider.notifier).resetDraft();
                        context.push(AppRoutes.categorySelection);
                      },
                    ),
                    _DonateOptionCard(
                      icon: Icons.explore_outlined,
                      iconBg: AppColors.secondaryLight,
                      iconColor: AppColors.secondary,
                      title: 'Explore NGOs',
                      subtitle:
                          'Browse verified NGOs, see what items they currently need, and view details.',
                      onTap: () => context.push(AppRoutes.ngos),
                    ),
                    _DonateOptionCard(
                      icon: Icons.qr_code_2_rounded,
                      iconBg: AppColors.accentLight,
                      iconColor: AppColors.accentDark,
                      title: 'Money Donation',
                      subtitle:
                          'Donate an amount via a prefilled UPI QR code for an admin-verified NGO.',
                      badgeLabel: 'UPI QR',
                      onTap: () => context.push(AppRoutes.moneyDonation),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.sectionSpacing),
                AppCard(
                  backgroundColor: AppColors.surfaceVariant,
                  child: Row(
                    children: [
                      const Icon(
                        Icons.volunteer_activism_rounded,
                        color: AppColors.primary,
                      ),
                      const SizedBox(width: AppDimensions.md),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Total items donated',
                              style: AppTextStyles.titleMedium,
                            ),
                            Text(
                              'Synced from your verified donation records',
                              style: AppTextStyles.bodySmall,
                            ),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppDimensions.lg,
                          vertical: AppDimensions.sm,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius:
                              BorderRadius.circular(AppDimensions.radiusMd),
                          border: Border.all(color: AppColors.border),
                        ),
                        child: Text(
                          '$totalDonatedCount',
                          style: AppTextStyles.titleLarge.copyWith(
                            color: AppColors.primary,
                          ),
                        ),
                      ),
                    ],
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

class _DonateOptionCard extends StatelessWidget {
  const _DonateOptionCard({
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.badgeLabel,
  });

  final IconData icon;
  final Color iconBg;
  final Color iconColor;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final String? badgeLabel;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: onTap,
      backgroundColor: AppColors.surface,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(
              color: iconBg,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Icon(icon, size: 26, color: iconColor),
          ),
          const SizedBox(width: AppDimensions.lg),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(title, style: AppTextStyles.titleLarge),
                    ),
                    if (badgeLabel != null)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppDimensions.sm + 2,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.accentLight,
                          borderRadius:
                              BorderRadius.circular(AppDimensions.radiusPill),
                        ),
                        child: Text(
                          badgeLabel!,
                          style: AppTextStyles.labelSmall.copyWith(
                            color: AppColors.accentDark,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: AppDimensions.xs),
                Text(subtitle, style: AppTextStyles.bodyMedium),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.sm),
          const Padding(
            padding: EdgeInsets.only(top: 12),
            child: Icon(Icons.chevron_right_rounded, color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}
