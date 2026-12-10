import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/constants/app_constants.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/category_chip.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/ngo_card.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/search_field.dart';
import '../../../../core/widgets/secondary_button.dart';
import '../providers/ngo_discovery_provider.dart';

class NgoListScreen extends ConsumerStatefulWidget {
  const NgoListScreen({super.key});

  @override
  ConsumerState<NgoListScreen> createState() => _NgoListScreenState();
}

class _NgoListScreenState extends ConsumerState<NgoListScreen> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController(
      text: ref.read(ngoFilterProvider).query,
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final filter = ref.watch(ngoFilterProvider);
    final ngosAsync = ref.watch(ngoListProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Discover NGOs'),
        actions: [
          FilterChip(
            label: const Text('Verified only'),
            selected: filter.verifiedOnly,
            onSelected: (val) =>
                ref.read(ngoFilterProvider.notifier).setVerifiedOnly(val),
          ),
          const SizedBox(width: AppDimensions.md),
        ],
      ),
      body: SafeArea(
        child: ResponsivePageContainer(
          child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    AppDimensions.screenPadding,
                    AppDimensions.sm,
                    AppDimensions.screenPadding,
                    AppDimensions.sm,
                  ),
                  child: Column(
                    children: [
                      SearchField(
                        controller: _searchController,
                        hintText: 'Search NGOs by name, city, or need...',
                        onChanged: (value) =>
                            ref.read(ngoFilterProvider.notifier).setQuery(value),
                      ),
                      const SizedBox(height: AppDimensions.md),
                      SizedBox(
                        height: 42,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          itemCount: AppConstants.donationCategories.length,
                          separatorBuilder: (_, __) =>
                              const SizedBox(width: AppDimensions.sm),
                          itemBuilder: (context, index) {
                            final category = AppConstants.donationCategories[index];
                            return CategoryChip(
                              label: category,
                              selected: filter.category == category,
                              onSelected: () => ref
                                  .read(ngoFilterProvider.notifier)
                                  .setCategory(category),
                            );
                          },
                        ),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: ngosAsync.when(
                    loading: () => ListView.separated(
                      padding: const EdgeInsets.all(AppDimensions.screenPadding),
                      itemCount: 3,
                      separatorBuilder: (_, __) =>
                          const SizedBox(height: AppDimensions.md),
                      itemBuilder: (_, __) => const LoadingSkeletonCard(height: 120),
                    ),
                    error: (error, _) {
                      final message =
                          error is Failure ? error.message : error.toString();
                      return SingleChildScrollView(
                        padding: const EdgeInsets.all(AppDimensions.screenPadding),
                        child: Column(
                          children: [
                            ErrorStateWidget(
                              title: 'NGO Directory Unavailable',
                              message: message,
                              onRetry: () => ref.invalidate(ngoListProvider),
                            ),
                            if (error is NotFoundFailure) ...[
                              const SizedBox(height: AppDimensions.md),
                              SecondaryButton(
                                label: 'Load Development Preview Fixtures',
                                icon: Icons.visibility_outlined,
                                onPressed: () => ref
                                    .read(ngoFilterProvider.notifier)
                                    .setUseDevelopmentFixtures(true),
                              ),
                            ],
                          ],
                        ),
                      );
                    },
                    data: (result) {
                      if (result.ngos.isEmpty) {
                        return EmptyStateWidget(
                          icon: Icons.apartment_outlined,
                          title: 'No NGOs Found',
                          subtitle:
                              'Try adjusting your search or category filter to discover organizations.',
                          actionLabel: 'Clear Filters',
                          onAction: () {
                            _searchController.clear();
                            ref.read(ngoFilterProvider.notifier).clearFilters();
                          },
                        );
                      }

                      return SingleChildScrollView(
                        padding: AppBreakpoints.pagePadding(context),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (result.isDevelopmentFixture) ...[
                              _FixtureNoticeCard(
                                notice: result.backendNotice ??
                                    'Showing local development preview data.',
                                onDisable: () => ref
                                    .read(ngoFilterProvider.notifier)
                                    .setUseDevelopmentFixtures(false),
                              ),
                              const SizedBox(height: AppDimensions.md),
                            ],
                            ResponsiveGrid(
                              tabletColumns: 2,
                              desktopColumns: 3,
                              children: [
                                for (final ngo in result.ngos)
                                  NgoCard(
                                    name: ngo.name,
                                    location: ngo.location,
                                    acceptedCategories: ngo.acceptedCategories,
                                    isVerified: ngo.isVerified,
                                    imageUrl: ngo.imageUrl,
                                    requirementsSummary:
                                        ngo.requirements.isNotEmpty
                                            ? ngo.requirements
                                                .map((r) =>
                                                    '${r.title} (${r.remainingQuantity} ${r.unit})')
                                                .join(' • ')
                                            : null,
                                    onSelect: () => context.push(
                                      AppRoutes.ngoDetailsPath(ngo.id),
                                    ),
                                  ),
                              ],
                            ),
                          ],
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

class _FixtureNoticeCard extends StatelessWidget {
  const _FixtureNoticeCard({
    required this.notice,
    required this.onDisable,
  });

  final String notice;
  final VoidCallback onDisable;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      backgroundColor: AppColors.accentLight,
      borderColor: AppColors.accent,
      padding: const EdgeInsets.all(AppDimensions.md),
      child: Row(
        children: [
          const Icon(Icons.info_outline_rounded, color: AppColors.accentDark),
          const SizedBox(width: AppDimensions.sm),
          Expanded(
            child: Text(
              notice,
              style: AppTextStyles.bodySmall.copyWith(color: AppColors.textPrimary),
            ),
          ),
          TextButton(
            onPressed: onDisable,
            child: const Text('Use Live API'),
          ),
        ],
      ),
    );
  }
}
