import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../domain/entities/admin_entities.dart';
import '../providers/admin_panel_provider.dart';

class AdminDashboardSection extends ConsumerWidget {
  const AdminDashboardSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final dashAsync = ref.watch(adminDashboardProvider);

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(adminDashboardProvider);
        await ref.read(adminDashboardProvider.future);
      },
      child: dashAsync.when(
        loading: () => const LoadingWidget(message: 'Loading platform analytics...'),
        error: (err, _) => ErrorStateWidget(
          message: err.toString(),
          onRetry: () => ref.invalidate(adminDashboardProvider),
        ),
        data: (dash) {
          final m = dash.metrics;
          final kpis = [
            ('Donors', m.totalDonors, Icons.people_outline_rounded),
            ('NGOs', m.totalNgos, Icons.apartment_rounded),
            ('Pickers', m.totalPickers, Icons.local_shipping_outlined),
            ('Physical Donations', m.totalPhysicalDonations, Icons.inventory_2_outlined),
            ('Pending NGOs', m.pendingNgoVerifications, Icons.verified_user_outlined),
            ('Pending Pickers', m.pendingPickerVerifications, Icons.badge_outlined),
            ('Awaiting Assignment', m.pendingAssignments, Icons.assignment_late_outlined),
            ('Active Pickups', m.activePickups, Icons.directions_run_rounded),
            ('Active Deliveries', m.activeDeliveries, Icons.route_outlined),
            ('Completed', m.completedDonations, Icons.check_circle_outline_rounded),
            ('Open Complaints', m.pendingComplaints, Icons.report_problem_outlined),
            ('Money Donations', m.totalMoneyDonations, Icons.payments_outlined),
          ];

          return ListView(
            padding: const EdgeInsets.all(AppDimensions.screenPadding),
            children: [
              const Text('Platform Overview', style: AppTextStyles.headlineMedium),
              const SizedBox(height: AppDimensions.xs),
              const Text(
                'Live statistics aggregated from ARPIVA database records.',
                style: AppTextStyles.bodyMedium,
              ),
              const SizedBox(height: AppDimensions.lg),
              Wrap(
                spacing: AppDimensions.md,
                runSpacing: AppDimensions.md,
                children: kpis
                    .map(
                      (k) => SizedBox(
                        width: 175,
                        child: AppCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Icon(k.$3, color: AppColors.primary, size: 22),
                              const SizedBox(height: AppDimensions.sm),
                              Text(
                                k.$2.toString(),
                                style: AppTextStyles.headlineMedium.copyWith(
                                  color: AppColors.primary,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(k.$1, style: AppTextStyles.bodySmall),
                            ],
                          ),
                        ),
                      ),
                    )
                    .toList(),
              ),
              const SizedBox(height: AppDimensions.xl),
              _BarChartCard(
                title: 'Donations by Category',
                points: dash.donationsByCategory,
                emptyMessage: 'No category item data recorded yet.',
              ),
              const SizedBox(height: AppDimensions.md),
              _BarChartCard(
                title: 'Donation Status Distribution',
                points: dash.donationStatusDistribution,
                emptyMessage: 'No donations recorded yet.',
              ),
              const SizedBox(height: AppDimensions.md),
              _BarChartCard(
                title: 'Donations by Month',
                points: dash.donationsByMonth,
                emptyMessage: 'No monthly donation activity yet.',
              ),
              const SizedBox(height: AppDimensions.md),
              _BarChartCard(
                title: 'NGO Donation Activity',
                points: dash.ngoActivity,
                emptyMessage: 'No NGO activity recorded yet.',
              ),
              const SizedBox(height: AppDimensions.md),
              _BarChartCard(
                title: 'Picker Assignment Activity',
                points: dash.pickerActivity,
                emptyMessage: 'No picker activity recorded yet.',
              ),
            ],
          );
        },
      ),
    );
  }
}

class _BarChartCard extends StatelessWidget {
  const _BarChartCard({
    required this.title,
    required this.points,
    required this.emptyMessage,
  });

  final String title;
  final List<AdminChartPoint> points;
  final String emptyMessage;

  @override
  Widget build(BuildContext context) {
    final maxVal = points.fold<int>(
      1,
      (prev, element) => element.value > prev ? element.value : prev,
    );

    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: AppTextStyles.titleMedium),
          const SizedBox(height: AppDimensions.md),
          if (points.isEmpty)
            Text(emptyMessage, style: AppTextStyles.bodySmall)
          else
            ...points.map(
              (point) => Padding(
                padding: const EdgeInsets.only(bottom: AppDimensions.sm),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            point.label,
                            style: AppTextStyles.bodySmall,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        Text(
                          point.value.toString(),
                          style: AppTextStyles.labelSmall.copyWith(
                            color: AppColors.primary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    LinearProgressIndicator(
                      value: point.value / maxVal,
                      minHeight: 8,
                      backgroundColor: AppColors.surfaceVariant,
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
