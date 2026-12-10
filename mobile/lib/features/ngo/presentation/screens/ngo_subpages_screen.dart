import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/upi_qr_code.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../providers/ngo_management_provider.dart';

/// NGO Money Donations page displaying admin-configured UPI ID, preview QR,
/// and donor-generated manual QR intent logs (unverified).
class NgoMoneyDonationsScreen extends ConsumerWidget {
  const NgoMoneyDonationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final moneyAsync = ref.watch(ngoMoneyDonationsProvider);

    if (moneyAsync.isLoading && !moneyAsync.hasValue) {
      return const PortalCardListSkeleton(count: 2);
    }

    if (moneyAsync.hasError && !moneyAsync.hasValue) {
      return ErrorStateWidget(
        message: moneyAsync.error.toString(),
        onRetry: () => ref.invalidate(ngoMoneyDonationsProvider),
      );
    }

    final summary = moneyAsync.valueOrNull;
    if (summary == null) return const SizedBox.shrink();
    final hasUpi = summary.upiId != null && summary.upiId!.isNotEmpty;

    return Column(
      children: [
        if (moneyAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(ngoMoneyDonationsProvider);
              await ref.read(ngoMoneyDonationsProvider.future);
            },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: AppBreakpoints.pagePadding(context),
              child: ResponsivePageContainer(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Icon(
                                Icons.qr_code_2_rounded,
                                size: 32,
                                color: AppColors.primary,
                              ),
                              const SizedBox(width: AppDimensions.md),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'Direct UPI QR Receiving Configuration',
                                      style: AppTextStyles.titleLarge,
                                    ),
                                    Text(
                                      hasUpi
                                          ? 'Admin-verified UPI ID: ${summary.upiId}'
                                          : 'No administrator-configured UPI ID assigned yet.',
                                      style: AppTextStyles.bodyMedium,
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.md),
                          if (hasUpi)
                            Center(
                              child: Column(
                                children: [
                                  UpiQrCodeWidget(
                                    data:
                                        'upi://pay?pa=${Uri.encodeComponent(summary.upiId!)}&pn=${Uri.encodeComponent(summary.upiMerchantName ?? summary.organizationName)}&cu=INR',
                                    size: 180,
                                  ),
                                  const SizedBox(height: AppDimensions.sm),
                                  Text(
                                    '${summary.upiMerchantName ?? summary.organizationName} • ${summary.upiId}',
                                    style: AppTextStyles.labelLarge,
                                  ),
                                ],
                              ),
                            )
                          else
                            Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: AppColors.warningLight,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Text(
                                'For security, only an ARPIVA Administrator can configure and verify your NGO UPI ID before donors can generate money donation QR codes.',
                                style: AppTextStyles.bodyMedium,
                              ),
                            ),
                          const SizedBox(height: AppDimensions.md),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppColors.infoLight,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: const Text(
                              'Important: Donor QR scans happen in external UPI apps and are not automatically verified by ARPIVA. Please reconcile credits directly against your bank statement.',
                              style: AppTextStyles.bodySmall,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppDimensions.lg),
                    const Text(
                      'Recent Donor QR Intents (Unverified)',
                      style: AppTextStyles.titleMedium,
                    ),
                    const SizedBox(height: AppDimensions.sm),
                    if (summary.records.isEmpty)
                      const EmptyStateWidget(
                        icon: Icons.payments_outlined,
                        title: 'No Money QR Intents Yet',
                        subtitle:
                            'When donors generate a UPI QR code for your NGO, the unverified reference record will appear here.',
                      )
                    else
                      ...summary.records.map(
                        (r) => Padding(
                          padding:
                              const EdgeInsets.only(bottom: AppDimensions.sm),
                          child: AppCard(
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '${r.referenceCode} • INR ${r.amountInr}',
                                        style: AppTextStyles.titleMedium,
                                      ),
                                      Text(
                                        'Donor: ${r.donorName} • ${DateFormat('dd MMM yyyy, hh:mm a').format(r.createdAt.toLocal())}',
                                        style: AppTextStyles.bodySmall,
                                      ),
                                      if (r.donorNote != null &&
                                          r.donorNote!.isNotEmpty)
                                        Text(
                                          'Note: ${r.donorNote}',
                                          style: AppTextStyles.bodySmall,
                                        ),
                                    ],
                                  ),
                                ),
                                Chip(
                                  label: Text(r.status),
                                  backgroundColor: AppColors.warningLight,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// NGO Reports & Analytics view backed by GET /ngos/me/reports.
class NgoReportsScreen extends ConsumerWidget {
  const NgoReportsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final reportsAsync = ref.watch(ngoReportsProvider);

    if (reportsAsync.isLoading && !reportsAsync.hasValue) {
      return const PortalDashboardSkeleton();
    }

    if (reportsAsync.hasError && !reportsAsync.hasValue) {
      return ErrorStateWidget(
        message: reportsAsync.error.toString(),
        onRetry: () => ref.invalidate(ngoReportsProvider),
      );
    }

    final report = reportsAsync.valueOrNull;
    if (report == null) return const SizedBox.shrink();

    return Column(
      children: [
        if (reportsAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(ngoReportsProvider);
              await ref.read(ngoReportsProvider.future);
            },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: AppBreakpoints.pagePadding(context),
              child: ResponsivePageContainer(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ResponsiveGrid(
                      desktopColumns: 4,
                      tabletColumns: 2,
                      children: [
                        _ReportStatCard(
                          label: 'Total Donations',
                          value: '${report.totalDonations}',
                        ),
                        _ReportStatCard(
                          label: 'Distribution Logs',
                          value: '${report.totalDistributionRecords}',
                        ),
                        _ReportStatCard(
                          label: 'Units Distributed',
                          value: '${report.totalDistributedUnits}',
                        ),
                        _ReportStatCard(
                          label: 'Beneficiaries Reached',
                          value: '${report.totalBeneficiaries}',
                        ),
                      ],
                    ),
                    const SizedBox(height: AppDimensions.lg),
                    ResponsiveGrid(
                      desktopColumns: 2,
                      tabletColumns: 2,
                      children: [
                        _BreakdownCard(
                          title: 'Donations by Status',
                          entries: report.statusCounts,
                          emptyLabel: 'No donations recorded yet.',
                        ),
                        _BreakdownCard(
                          title: 'Items by Category',
                          entries: report.categoryTotals,
                          emptyLabel: 'No category totals available.',
                        ),
                      ],
                    ),
                    const SizedBox(height: AppDimensions.lg),
                    _BreakdownCard(
                      title: 'Monthly Activity Summary',
                      entries: report.monthlyTotals,
                      emptyLabel: 'No monthly data recorded yet.',
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _ReportStatCard extends StatelessWidget {
  const _ReportStatCard({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            value,
            style:
                AppTextStyles.headlineMedium.copyWith(color: AppColors.primary),
          ),
          const SizedBox(height: 4),
          Text(label, style: AppTextStyles.bodySmall),
        ],
      ),
    );
  }
}

class _BreakdownCard extends StatelessWidget {
  const _BreakdownCard({
    required this.title,
    required this.entries,
    required this.emptyLabel,
  });

  final String title;
  final Map<String, int> entries;
  final String emptyLabel;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: AppTextStyles.titleMedium),
          const SizedBox(height: AppDimensions.md),
          if (entries.isEmpty)
            Text(emptyLabel, style: AppTextStyles.bodyMedium)
          else
            ...entries.entries.map(
              (e) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(e.key, style: AppTextStyles.bodyLarge),
                    Text(
                      '${e.value}',
                      style: AppTextStyles.titleMedium.copyWith(
                        color: AppColors.primary,
                      ),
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

/// NGO Notifications screen using cached + cancellable provider.
class NgoNotificationsScreen extends ConsumerWidget {
  const NgoNotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notificationsAsync = ref.watch(ngoNotificationsProvider);

    if (notificationsAsync.isLoading && !notificationsAsync.hasValue) {
      return const PortalCardListSkeleton(count: 4);
    }

    if (notificationsAsync.hasError && !notificationsAsync.hasValue) {
      return ErrorStateWidget(
        message: notificationsAsync.error.toString(),
        onRetry: () => ref.invalidate(ngoNotificationsProvider),
      );
    }

    final items = notificationsAsync.valueOrNull ?? const [];

    return Column(
      children: [
        if (notificationsAsync.isLoading)
          const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(ngoNotificationsProvider);
              await ref.read(ngoNotificationsProvider.future);
            },
            child: items.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.notifications_none_rounded,
                        title: 'No Notifications',
                        subtitle:
                            'Alerts about new donor submissions, picker assignments, and deliveries will appear here.',
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: AppBreakpoints.pagePadding(context),
                    itemCount: items.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(height: AppDimensions.sm),
                    itemBuilder: (context, index) {
                      final item = items[index];
                      return ResponsivePageContainer(
                        child: AppCard(
                          backgroundColor: item.isRead
                              ? AppColors.surface
                              : AppColors.primaryLight,
                          onTap: item.isRead
                              ? null
                              : () async {
                                  await ref.read(dioClientProvider).patch<void>(
                                        ApiEndpoints.markNotificationRead(
                                            item.id),
                                      );
                                  ref.invalidate(ngoNotificationsProvider);
                                },
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      item.title,
                                      style: AppTextStyles.titleMedium,
                                    ),
                                  ),
                                  Text(
                                    DateFormat('dd MMM, hh:mm a')
                                        .format(item.createdAt.toLocal()),
                                    style: AppTextStyles.bodySmall,
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(item.message, style: AppTextStyles.bodyMedium),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }
}

/// NGO Account & Workspace Settings page.
class NgoSettingsScreen extends ConsumerWidget {
  const NgoSettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;

    return SingleChildScrollView(
      padding: AppBreakpoints.pagePadding(context),
      child: ResponsivePageContainer(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Account Information',
                      style: AppTextStyles.titleMedium),
                  const SizedBox(height: AppDimensions.sm),
                  Text(
                    'Coordinator: ${user?.fullName ?? 'Partner'}',
                    style: AppTextStyles.bodyLarge,
                  ),
                  Text(
                    'Email: ${user?.email ?? '-'}',
                    style: AppTextStyles.bodyMedium,
                  ),
                  Text(
                    'Role: ${user?.role.label ?? 'NGO Partner'}',
                    style: AppTextStyles.bodyMedium,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppDimensions.md),
            AppCard(
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.apartment_outlined,
                        color: AppColors.primary),
                    title: const Text('Organization Profile & Documents'),
                    subtitle: const Text(
                      'Update NGO details, logo, address, or upload verification docs.',
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.go(AppRoutes.ngoProfile),
                  ),
                  const Divider(),
                  ListTile(
                    leading: const Icon(Icons.logout_rounded,
                        color: AppColors.error),
                    title: const Text(
                      'Sign Out',
                      style: TextStyle(color: AppColors.error),
                    ),
                    subtitle: const Text(
                      'Revoke current session tokens on this device.',
                    ),
                    onTap: () async {
                      final ok = await ConfirmationDialog.show(
                        context,
                        title: 'Sign out?',
                        message: 'Sign out of your NGO portal account?',
                        confirmLabel: 'Sign Out',
                        destructive: true,
                      );
                      if (ok && context.mounted) {
                        await ref.read(authProvider.notifier).logout();
                      }
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
