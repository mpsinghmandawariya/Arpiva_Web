import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/constants/app_constants.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/arpiva_logo.dart';
import '../../../../core/widgets/category_chip.dart';
import '../../../../core/widgets/donation_item_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/ngo_card.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/search_field.dart';
import '../../../../core/widgets/secondary_button.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../../ngo_discovery/presentation/providers/ngo_discovery_provider.dart';
import '../providers/explore_provider.dart';

class ExploreScreen extends ConsumerStatefulWidget {
  const ExploreScreen({super.key});

  @override
  ConsumerState<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends ConsumerState<ExploreScreen> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController(
      text: ref.read(exploreFilterProvider).query,
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  IconData _iconForCategory(String name) {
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
        return Icons.grid_view_rounded;
    }
  }

  void _showNotificationsSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (context) => _LiveNotificationsSheet(dioClient: ref.read(dioClientProvider)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final filter = ref.watch(exploreFilterProvider);
    final feedAsync = ref.watch(exploreFeedProvider);

    final firstName = (user?.fullName ?? '').trim().split(' ').first;
    final greeting = firstName.isEmpty ? 'Welcome' : 'Hello, $firstName';

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async => ref.invalidate(exploreFeedProvider),
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: AppBreakpoints.pagePadding(context),
            child: ResponsivePageContainer(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      if (AppBreakpoints.isCompact(context) ||
                          MediaQuery.sizeOf(context).width < 840) ...[
                        const ArpivaLogo(size: 36, showWordmark: false),
                        const SizedBox(width: AppDimensions.sm),
                        const Text(
                          AppConstants.appName,
                          style: AppTextStyles.titleLarge,
                        ),
                      ] else
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(greeting, style: AppTextStyles.bodyMedium),
                              const Text(
                                'Discover Causes & Verified NGOs',
                                style: AppTextStyles.headlineMedium,
                              ),
                            ],
                          ),
                        ),
                      if (AppBreakpoints.isCompact(context) ||
                          MediaQuery.sizeOf(context).width < 840)
                        const Spacer(),
                      IconButton(
                        tooltip: 'Notifications',
                        onPressed: _showNotificationsSheet,
                        icon: const Icon(Icons.notifications_none_rounded),
                      ),
                      const SizedBox(width: AppDimensions.xs),
                      InkWell(
                        onTap: () => context.go(AppRoutes.profile),
                        borderRadius:
                            BorderRadius.circular(AppDimensions.radiusPill),
                        child: CircleAvatar(
                          radius: 18,
                          backgroundColor: AppColors.primary,
                          child: Text(
                            firstName.isNotEmpty
                                ? firstName[0].toUpperCase()
                                : 'D',
                            style: AppTextStyles.labelLarge.copyWith(
                              color: AppColors.textOnPrimary,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppDimensions.lg),
                  AppCard(
                    backgroundColor: AppColors.surface,
                    padding: EdgeInsets.all(
                      AppBreakpoints.isCompact(context)
                          ? AppDimensions.lg
                          : AppDimensions.xl,
                    ),
                    child: LayoutBuilder(
                      builder: (context, constraints) {
                        final wideHero = constraints.maxWidth >= 680;
                        final headlineBlock = Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (MediaQuery.sizeOf(context).width < 840) ...[
                              Text(greeting, style: AppTextStyles.bodyMedium),
                              const SizedBox(height: 2),
                            ],
                            const Text(
                              'Make a difference today.',
                              style: AppTextStyles.displayLarge,
                            ),
                            const SizedBox(height: AppDimensions.xs),
                            const Text(
                              'Give useful things a second life. Connect directly with verified NGOs and track every pickup.',
                              style: AppTextStyles.bodyMedium,
                            ),
                          ],
                        );
                        final searchBar = SearchField(
                          controller: _searchController,
                          hintText: 'Search items, categories or NGOs',
                          onChanged: (value) => ref
                              .read(exploreFilterProvider.notifier)
                              .setQuery(value),
                        );
                        if (!wideHero) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              headlineBlock,
                              const SizedBox(height: AppDimensions.lg),
                              searchBar,
                            ],
                          );
                        }
                        return Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Expanded(flex: 6, child: headlineBlock),
                            const SizedBox(width: AppDimensions.xl),
                            Expanded(
                              flex: 5,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  searchBar,
                                  const SizedBox(height: AppDimensions.sm),
                                  Align(
                                    alignment: Alignment.centerRight,
                                    child: FilledButton.icon(
                                      onPressed: () =>
                                          context.go(AppRoutes.donate),
                                      icon: const Icon(
                                          Icons.volunteer_activism_rounded),
                                      label: const Text('Start New Donation'),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: AppDimensions.sectionSpacing),
                  const Text('Explore categories', style: AppTextStyles.titleLarge),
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
                          icon: _iconForCategory(category),
                          selected: filter.selectedCategory == category,
                          onSelected: () => ref
                              .read(exploreFilterProvider.notifier)
                              .setCategory(category),
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: AppDimensions.sectionSpacing),
                  feedAsync.when(
                    loading: () => const Column(
                      children: [
                        LoadingSkeletonCard(height: 130),
                        SizedBox(height: AppDimensions.md),
                        LoadingSkeletonCard(height: 130),
                      ],
                    ),
                    error: (error, _) {
                      final message =
                          error is Failure ? error.message : error.toString();
                      return Column(
                        children: [
                          ErrorStateWidget(
                            title: 'Discovery Feed Unavailable',
                            message: message,
                            onRetry: () => ref.invalidate(exploreFeedProvider),
                          ),
                          if (error is NotFoundFailure) ...[
                            const SizedBox(height: AppDimensions.md),
                            SecondaryButton(
                              label: 'Preview Explore with Development Fixtures',
                              icon: Icons.visibility_outlined,
                              onPressed: () {
                                ref
                                    .read(exploreFilterProvider.notifier)
                                    .setUseDevelopmentFixtures(true);
                                ref
                                    .read(ngoFilterProvider.notifier)
                                    .setUseDevelopmentFixtures(true);
                              },
                            ),
                          ],
                        ],
                      );
                    },
                    data: (result) {
                      final hasAnyResults =
                          result.ngos.isNotEmpty || result.opportunities.isNotEmpty;

                      if (!hasAnyResults) {
                        return EmptyStateWidget(
                          icon: Icons.search_off_rounded,
                          title: 'No matching results',
                          subtitle:
                              'No items or NGOs matched your current search or category.',
                          actionLabel: 'Reset Search',
                          onAction: () {
                            _searchController.clear();
                            ref.read(exploreFilterProvider.notifier).clearFilters();
                          },
                        );
                      }

                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (result.isDevelopmentFixture) ...[
                            AppCard(
                              backgroundColor: AppColors.accentLight,
                              borderColor: AppColors.accent,
                              padding: const EdgeInsets.all(AppDimensions.md),
                              child: Row(
                                children: [
                                  const Icon(
                                    Icons.info_outline_rounded,
                                    color: AppColors.accentDark,
                                  ),
                                  const SizedBox(width: AppDimensions.sm),
                                  Expanded(
                                    child: Text(
                                      result.backendNotice ??
                                          'Showing local development preview data.',
                                      style: AppTextStyles.bodySmall.copyWith(
                                        color: AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                  TextButton(
                                    onPressed: () {
                                      ref
                                          .read(exploreFilterProvider.notifier)
                                          .setUseDevelopmentFixtures(false);
                                      ref
                                          .read(ngoFilterProvider.notifier)
                                          .setUseDevelopmentFixtures(false);
                                    },
                                    child: const Text('Live API'),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: AppDimensions.sectionSpacing),
                          ],
                          Row(
                            children: [
                              const Expanded(
                                child: Text(
                                  'NGO Discovery',
                                  style: AppTextStyles.titleLarge,
                                ),
                              ),
                              TextButton(
                                onPressed: () {
                                  ref
                                      .read(ngoFilterProvider.notifier)
                                      .setUseDevelopmentFixtures(
                                        result.isDevelopmentFixture,
                                      );
                                  context.push(AppRoutes.ngos);
                                },
                                child: const Text('View All'),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          ResponsiveGrid(
                            tabletColumns: 2,
                            desktopColumns: 2,
                            children: [
                              for (final ngo in result.ngos.take(4))
                                NgoCard(
                                  name: ngo.name,
                                  location: ngo.location,
                                  acceptedCategories: ngo.acceptedCategories,
                                  isVerified: ngo.isVerified,
                                  imageUrl: ngo.imageUrl,
                                  requirementsSummary: ngo.requirements.isNotEmpty
                                      ? '${ngo.requirements.first.title} (${ngo.requirements.first.remainingQuantity} ${ngo.requirements.first.unit})'
                                      : null,
                                  onSelect: () {
                                    ref
                                        .read(ngoFilterProvider.notifier)
                                        .setUseDevelopmentFixtures(
                                          result.isDevelopmentFixture,
                                        );
                                    context.push(
                                      AppRoutes.ngoDetailsPath(ngo.id),
                                    );
                                  },
                                ),
                            ],
                          ),
                          if (result.opportunities.isNotEmpty) ...[
                            const SizedBox(height: AppDimensions.lg),
                            const Text(
                              'Needed Items',
                              style: AppTextStyles.titleLarge,
                            ),
                            const SizedBox(height: AppDimensions.md),
                            ResponsiveGrid(
                              tabletColumns: 2,
                              desktopColumns: 2,
                              children: [
                                for (final opp in result.opportunities)
                                  DonationItemCard(
                                    title: opp.title,
                                    description: opp.description,
                                    category: opp.category,
                                    ngoName: opp.ngoName,
                                    isNgoVerified: opp.isNgoVerified,
                                    quantityLabel: opp.quantityLabel,
                                    imageUrl: opp.imageUrl,
                                    onTap: () {
                                      ref
                                          .read(ngoFilterProvider.notifier)
                                          .setUseDevelopmentFixtures(
                                            result.isDevelopmentFixture,
                                          );
                                      context.push(
                                        AppRoutes.ngoDetailsPath(opp.ngoId),
                                      );
                                    },
                                    onActionPressed: () =>
                                        context.go(AppRoutes.donate),
                                  ),
                              ],
                            ),
                          ],
                        ],
                      );
                    },
                  ),
                  const SizedBox(height: AppDimensions.sm),
                  AppCard(
                    backgroundColor: AppColors.primary,
                    borderColor: AppColors.primary,
                    padding: const EdgeInsets.all(AppDimensions.xl),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Your kindness matters.',
                          style: AppTextStyles.headlineMedium.copyWith(
                            color: AppColors.textOnPrimary,
                          ),
                        ),
                        const SizedBox(height: AppDimensions.xs),
                        Text(
                          'Have something useful to donate? Start your donation journey today.',
                          style: AppTextStyles.bodyMedium.copyWith(
                            color: AppColors.primaryLight,
                          ),
                        ),
                        const SizedBox(height: AppDimensions.lg),
                        FilledButton(
                          onPressed: () => context.go(AppRoutes.donate),
                          style: FilledButton.styleFrom(
                            backgroundColor: AppColors.accent,
                            foregroundColor: AppColors.textPrimary,
                          ),
                          child: const Text('Donate an Item'),
                        ),
                      ],
                    ),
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

class _LiveNotificationsSheet extends StatefulWidget {
  const _LiveNotificationsSheet({required this.dioClient});

  final DioClient dioClient;

  @override
  State<_LiveNotificationsSheet> createState() =>
      _LiveNotificationsSheetState();
}

class _LiveNotificationsSheetState extends State<_LiveNotificationsSheet> {
  late Future<List<Map<String, dynamic>>> _future;

  @override
  void initState() {
    super.initState();
    _future = _fetchNotifications();
  }

  Future<List<Map<String, dynamic>>> _fetchNotifications() async {
    final response =
        await widget.dioClient.get<dynamic>(ApiEndpoints.notifications);
    final raw = response.data;
    if (raw is List) {
      return raw.whereType<Map<String, dynamic>>().toList();
    }
    return const [];
  }

  Future<void> _markRead(String id) async {
    try {
      await widget.dioClient.patch<dynamic>(
        ApiEndpoints.markNotificationRead(id),
      );
      setState(() => _future = _fetchNotifications());
    } catch (_) {
      // Ignore transient mark-read failures in sheet
    }
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 460),
        child: Padding(
          padding: const EdgeInsets.all(AppDimensions.xl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text('Notifications', style: AppTextStyles.titleLarge),
                  ),
                  IconButton(
                    tooltip: 'Refresh',
                    onPressed: () =>
                        setState(() => _future = _fetchNotifications()),
                    icon: const Icon(Icons.refresh_rounded),
                  ),
                ],
              ),
              const SizedBox(height: AppDimensions.sm),
              Flexible(
                child: FutureBuilder<List<Map<String, dynamic>>>(
                  future: _future,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Padding(
                        padding: EdgeInsets.all(AppDimensions.xl),
                        child: Center(child: CircularProgressIndicator()),
                      );
                    }
                    if (snapshot.hasError) {
                      return Padding(
                        padding: const EdgeInsets.symmetric(
                            vertical: AppDimensions.md),
                        child: Text(
                          'Could not load notifications right now.',
                          style: AppTextStyles.bodyMedium,
                        ),
                      );
                    }
                    final items = snapshot.data ?? const [];
                    if (items.isEmpty) {
                      return const Padding(
                        padding:
                            EdgeInsets.symmetric(vertical: AppDimensions.lg),
                        child: Text(
                          'No notifications yet. Updates on NGO acceptance, picker assignment, and delivery appear here.',
                          style: AppTextStyles.bodyMedium,
                        ),
                      );
                    }
                    return ListView.separated(
                      shrinkWrap: true,
                      itemCount: items.length,
                      separatorBuilder: (_, __) => const Divider(height: 1),
                      itemBuilder: (context, index) {
                        final item = items[index];
                        final id = (item['id'] ?? '').toString();
                        final isRead = item['isRead'] as bool? ?? false;
                        return ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: Icon(
                            isRead
                                ? Icons.notifications_none_rounded
                                : Icons.notifications_active_rounded,
                            color: isRead
                                ? AppColors.textSecondary
                                : AppColors.primary,
                          ),
                          title: Text(
                            (item['title'] ?? 'Notification').toString(),
                            style: AppTextStyles.titleMedium,
                          ),
                          subtitle: Text(
                            (item['message'] ?? '').toString(),
                            style: AppTextStyles.bodySmall,
                          ),
                          trailing: !isRead && id.isNotEmpty
                              ? TextButton(
                                  onPressed: () => _markRead(id),
                                  child: const Text('Mark read'),
                                )
                              : null,
                        );
                      },
                    );
                  },
                ),
              ),
              const SizedBox(height: AppDimensions.lg),
              PrimaryButton(
                label: 'Close',
                onPressed: () => Navigator.of(context).pop(),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
