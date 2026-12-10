import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../providers/admin_panel_provider.dart';

class AdminReportsSection extends ConsumerStatefulWidget {
  const AdminReportsSection({super.key});

  @override
  ConsumerState<AdminReportsSection> createState() =>
      _AdminReportsSectionState();
}

class _AdminReportsSectionState extends ConsumerState<AdminReportsSection> {
  bool _isExporting = false;

  static const _types = [
    ('donations', 'Donations'),
    ('donors', 'Donors'),
    ('ngos', 'NGOs'),
    ('pickers', 'Pickers'),
    ('categories', 'Categories'),
    ('complaints', 'Complaints'),
    ('distributions', 'Distribution'),
    ('payments', 'Payments'),
  ];

  Future<void> _exportCsv(String type) async {
    setState(() => _isExporting = true);
    try {
      final csv = await ref
          .read(adminPanelRemoteDataSourceProvider)
          .exportReportCsv(type: type);
      if (csv.isNotEmpty) {
        await Clipboard.setData(ClipboardData(text: csv));
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(
          SnackBar(
            content: Text(
              csv.isEmpty
                  ? 'No rows available to export for $type.'
                  : 'CSV report for $type copied to clipboard.',
            ),
          ),
        );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isExporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final activeType = ref.watch(adminReportTypeProvider);
    final reportAsync = ref.watch(adminReportProvider);

    return Column(
      children: [
        SizedBox(
          height: 52,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.screenPadding,
              vertical: AppDimensions.xs,
            ),
            scrollDirection: Axis.horizontal,
            itemCount: _types.length,
            separatorBuilder: (_, __) => const SizedBox(width: AppDimensions.sm),
            itemBuilder: (context, index) {
              final (value, label) = _types[index];
              return ChoiceChip(
                label: Text(label),
                selected: activeType == value,
                onSelected: (_) =>
                    ref.read(adminReportTypeProvider.notifier).setType(value),
              );
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.screenPadding,
          ),
          child: Align(
            alignment: Alignment.centerRight,
            child: OutlinedButton.icon(
              onPressed: _isExporting ? null : () => _exportCsv(activeType),
              icon: const Icon(Icons.download_rounded),
              label: const Text('Export CSV'),
            ),
          ),
        ),
        Expanded(
          child: reportAsync.when(
            loading: () => const LoadingWidget(message: 'Generating report...'),
            error: (err, _) => ErrorStateWidget(
              message: err.toString(),
              onRetry: () => ref.invalidate(adminReportProvider),
            ),
            data: (report) {
              if (!report.implemented) {
                return EmptyStateWidget(
                  icon: Icons.hourglass_bottom_rounded,
                  title: 'Module Pending Previous Phase',
                  subtitle: report.message ??
                      'Data for this report will populate once the corresponding phase is implemented.',
                );
              }
              if (report.rows.isEmpty) {
                return const EmptyStateWidget(
                  icon: Icons.assessment_outlined,
                  title: 'No matching report rows',
                  subtitle: 'No database records matched the current report filter.',
                );
              }

              return ListView.separated(
                padding: const EdgeInsets.all(AppDimensions.screenPadding),
                itemCount: report.rows.length,
                separatorBuilder: (_, __) =>
                    const SizedBox(height: AppDimensions.sm),
                itemBuilder: (context, index) {
                  final row = report.rows[index];
                  return AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: row.entries
                          .map(
                            (entry) => Padding(
                              padding: const EdgeInsets.only(bottom: 3),
                              child: Row(
                                children: [
                                  SizedBox(
                                    width: 140,
                                    child: Text(
                                      entry.key,
                                      style: AppTextStyles.labelSmall.copyWith(
                                        color: AppColors.textSecondary,
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(
                                      entry.value.toString(),
                                      style: AppTextStyles.bodySmall,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          )
                          .toList(),
                    ),
                  );
                },
              );
            },
          ),
        ),
      ],
    );
  }
}
