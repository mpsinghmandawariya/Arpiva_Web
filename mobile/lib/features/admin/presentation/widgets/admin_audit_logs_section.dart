import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../providers/admin_panel_provider.dart';

class AdminAuditLogsSection extends ConsumerWidget {
  const AdminAuditLogsSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final logsAsync = ref.watch(adminAuditLogsProvider);

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(adminAuditLogsProvider);
        await ref.read(adminAuditLogsProvider.future);
      },
      child: logsAsync.when(
        loading: () => const LoadingWidget(message: 'Loading audit logs...'),
        error: (err, _) => ErrorStateWidget(
          message: err.toString(),
          onRetry: () => ref.invalidate(adminAuditLogsProvider),
        ),
        data: (logs) {
          if (logs.isEmpty) {
            return ListView(
              padding: const EdgeInsets.all(AppDimensions.screenPadding),
              children: const [
                EmptyStateWidget(
                  icon: Icons.history_edu_outlined,
                  title: 'No audit records yet',
                  subtitle:
                      'Administrative actions are recorded automatically in this append-only ledger.',
                ),
              ],
            );
          }

          return ListView.separated(
            padding: const EdgeInsets.all(AppDimensions.screenPadding),
            itemCount: logs.length,
            separatorBuilder: (_, __) =>
                const SizedBox(height: AppDimensions.sm),
            itemBuilder: (context, index) {
              final log = logs[index];
              return AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            log.action,
                            style: AppTextStyles.titleMedium.copyWith(
                              color: AppColors.primary,
                            ),
                          ),
                        ),
                        Text(
                          DateFormat.yMMMd().add_jm().format(log.createdAt),
                          style: AppTextStyles.bodySmall,
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${log.entityType} (${log.entityId}) • By ${log.actorName}',
                      style: AppTextStyles.bodySmall,
                    ),
                    if (log.details?.isNotEmpty == true) ...[
                      const SizedBox(height: 4),
                      Text(log.details!, style: AppTextStyles.bodyMedium),
                    ],
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
}
