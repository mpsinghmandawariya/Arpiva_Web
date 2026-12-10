import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/authenticated_image.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../domain/entities/donation_record_entity.dart';
import '../providers/history_provider.dart';

/// Donation history screen organized into Pending, Active, and Completed buckets.
class HistoryScreen extends ConsumerWidget {
  const HistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final selectedBucket = ref.watch(selectedHistoryBucketProvider);
    final historyAsync = ref.watch(donationHistoryProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('History'),
        actions: [
          IconButton(
            tooltip: 'Refresh history',
            onPressed: () => ref.invalidate(donationHistoryProvider),
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: SafeArea(
        child: ResponsivePageContainer(
          padding: EdgeInsets.symmetric(
            horizontal: AppBreakpoints.isCompact(context) ? 0 : 16,
          ),
          child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    AppDimensions.screenPadding,
                    AppDimensions.sm,
                    AppDimensions.screenPadding,
                    AppDimensions.md,
                  ),
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceVariant,
                      borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                    ),
                    child: Row(
                      children: DonationHistoryBucket.values.map((bucket) {
                        final selected = bucket == selectedBucket;
                        return Expanded(
                          child: Material(
                            color: selected ? AppColors.surface : Colors.transparent,
                            borderRadius:
                                BorderRadius.circular(AppDimensions.radiusSm),
                            child: InkWell(
                              onTap: () => ref
                                  .read(selectedHistoryBucketProvider.notifier)
                                  .select(bucket),
                              borderRadius:
                                  BorderRadius.circular(AppDimensions.radiusSm),
                              child: Container(
                                height: 42,
                                alignment: Alignment.center,
                                child: Text(
                                  bucket.label,
                                  style: AppTextStyles.labelLarge.copyWith(
                                    color: selected
                                        ? AppColors.primary
                                        : AppColors.textSecondary,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ),
                Expanded(
                  child: historyAsync.when(
                    loading: () => ListView.separated(
                      padding: const EdgeInsets.all(AppDimensions.screenPadding),
                      itemCount: 3,
                      separatorBuilder: (_, __) =>
                          const SizedBox(height: AppDimensions.md),
                      itemBuilder: (_, __) => const LoadingSkeletonCard(height: 110),
                    ),
                    error: (error, _) {
                      final message =
                          error is Failure ? error.message : error.toString();
                      return SingleChildScrollView(
                        padding: const EdgeInsets.all(AppDimensions.screenPadding),
                        child: Column(
                          children: [
                            ErrorStateWidget(
                              title: error is NotFoundFailure
                                  ? 'History Endpoint Pending'
                                  : 'Unable to Load History',
                              message: message,
                              onRetry: () => ref.invalidate(donationHistoryProvider),
                            ),
                            if (error is NotFoundFailure) ...[
                              const SizedBox(height: AppDimensions.md),
                              FilledButton(
                                onPressed: () => context.go(AppRoutes.donate),
                                child: const Text('Go to Donate'),
                              ),
                            ],
                          ],
                        ),
                      );
                    },
                    data: (records) {
                      final filtered = records
                          .where((r) => r.bucket == selectedBucket)
                          .toList();

                      if (filtered.isEmpty) {
                        return EmptyStateWidget(
                          icon: Icons.history_rounded,
                          title: 'No ${selectedBucket.label} Donations',
                          subtitle: records.isEmpty
                              ? 'You have not submitted any donations yet. Start donating to track your impact.'
                              : 'There are currently no donations in the ${selectedBucket.label.toLowerCase()} stage.',
                          actionLabel: 'Start Donating',
                          onAction: () => context.go(AppRoutes.donate),
                        );
                      }

                      return RefreshIndicator(
                        onRefresh: () async =>
                            ref.invalidate(donationHistoryProvider),
                        child: SingleChildScrollView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: AppBreakpoints.pagePadding(context),
                          child: ResponsiveGrid(
                            tabletColumns: 2,
                            desktopColumns: 2,
                            children: [
                              for (final record in filtered)
                                _HistoryCard(
                                  record: record,
                                  onViewDetails: () => context.push(
                                    AppRoutes.donationDetailsPath(record.id),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
    );
  }
}

class _HistoryCard extends StatelessWidget {
  const _HistoryCard({
    required this.record,
    required this.onViewDetails,
  });

  final DonationRecordEntity record;
  final VoidCallback onViewDetails;

  @override
  Widget build(BuildContext context) {
    final dateText = DateFormat.yMMMd().format(record.submittedAt);

    return AppCard(
      onTap: onViewDetails,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _Thumbnail(imageUrl: record.itemImageUrl),
              const SizedBox(width: AppDimensions.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            record.itemName,
                            style: AppTextStyles.titleMedium,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: AppDimensions.sm),
                        StatusBadge(status: record.status),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Ref: ${record.donationCode}',
                      style: AppTextStyles.bodySmall,
                    ),
                    Text(
                      record.ngoName != null && record.ngoName!.isNotEmpty
                          ? 'NGO: ${record.ngoName} • $dateText'
                          : 'Submitted: $dateText',
                      style: AppTextStyles.bodySmall,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.md),
          Align(
            alignment: Alignment.centerRight,
            child: OutlinedButton(
              onPressed: onViewDetails,
              style: OutlinedButton.styleFrom(
                minimumSize: const Size(120, AppDimensions.buttonHeightSm),
              ),
              child: const Text('View Details'),
            ),
          ),
        ],
      ),
    );
  }
}

class _Thumbnail extends StatelessWidget {
  const _Thumbnail({this.imageUrl});

  final String? imageUrl;

  @override
  Widget build(BuildContext context) {
    if (imageUrl != null && imageUrl!.isNotEmpty) {
      if (imageUrl!.startsWith('/api/')) {
        return AuthenticatedImage(
          url: imageUrl!,
          width: 56,
          height: 56,
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        );
      }
      return ClipRRect(
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: Image.network(
          imageUrl!,
          width: 56,
          height: 56,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => const _FallbackThumb(),
        ),
      );
    }
    return const _FallbackThumb();
  }
}

class _FallbackThumb extends StatelessWidget {
  const _FallbackThumb();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 56,
      height: 56,
      decoration: BoxDecoration(
        color: AppColors.primaryLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: const Icon(Icons.inventory_2_outlined, color: AppColors.primary),
    );
  }
}
