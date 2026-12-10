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
import '../../../../core/widgets/secondary_button.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../../shared/enums/donation_status.dart';
import '../../../history/presentation/providers/history_provider.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class DonationSuccessScreen extends ConsumerWidget {
  const DonationSuccessScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final submitted = ref.watch(donationFlowProvider).submittedDonation;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Donation Submitted'),
        automaticallyImplyLeading: false,
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: AppDimensions.maxWizardWidth),
            child: ListView(
              padding: const EdgeInsets.all(AppDimensions.screenPadding),
              children: [
                const DonationStepHeader(
                  currentStep: 8,
                  totalSteps: 8,
                  title: 'Thank you for giving!',
                  subtitle:
                      'Your donation has been recorded and is now awaiting NGO acceptance.',
                ),
                const SizedBox(height: AppDimensions.xl),
                AppCard(
                  padding: const EdgeInsets.all(AppDimensions.xl),
                  child: Column(
                    children: [
                      const CircleAvatar(
                        radius: 34,
                        backgroundColor: AppColors.successLight,
                        child: Icon(
                          Icons.check_circle_rounded,
                          size: 40,
                          color: AppColors.success,
                        ),
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      Text(
                        submitted?.donationCode ?? 'ARP-PENDING',
                        style: AppTextStyles.headlineMedium.copyWith(
                          color: AppColors.primary,
                        ),
                      ),
                      const SizedBox(height: AppDimensions.sm),
                      StatusBadge(
                        status: submitted?.status ?? DonationStatus.pending,
                      ),
                      const Divider(height: AppDimensions.xxl),
                      if (submitted != null) ...[
                        Text(
                          'NGO: ${submitted.ngoName}',
                          style: AppTextStyles.bodyLarge,
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: AppDimensions.xs),
                        Text(
                          'Preferred Pickup: ${DateFormat.yMMMd().format(submitted.pickupDate)} (${submitted.pickupTimeSlot})',
                          style: AppTextStyles.bodyMedium,
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: AppDimensions.xs),
                        Text(
                          'Items Listed: ${submitted.itemsCount}',
                          style: AppTextStyles.bodyMedium,
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: AppDimensions.xl),
                PrimaryButton(
                  label: 'View in History',
                  onPressed: () {
                    final donationId = submitted?.id;
                    ref.invalidate(donationHistoryProvider);
                    ref.read(donationFlowProvider.notifier).resetDraft();
                    if (donationId != null && donationId.isNotEmpty) {
                      context.go(AppRoutes.history);
                    } else {
                      context.go(AppRoutes.history);
                    }
                  },
                ),
                const SizedBox(height: AppDimensions.md),
                SecondaryButton(
                  label: 'Donate Another Item',
                  onPressed: () {
                    ref.read(donationFlowProvider.notifier).resetDraft();
                    context.go(AppRoutes.donate);
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
