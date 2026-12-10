import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../../shared/enums/donation_status.dart';
import '../providers/admin_panel_provider.dart';

class AdminDonationsSection extends ConsumerStatefulWidget {
  const AdminDonationsSection({super.key});

  @override
  ConsumerState<AdminDonationsSection> createState() =>
      _AdminDonationsSectionState();
}

class _AdminDonationsSectionState extends ConsumerState<AdminDonationsSection> {
  final _searchCtrl = TextEditingController();

  static const _statuses = [
    ('ALL', 'All'),
    ('PENDING', 'Pending'),
    ('ACCEPTED', 'Accepted'),
    ('PICKER_ASSIGNED', 'Assigned'),
    ('PICKED_UP', 'Picked Up'),
    ('DELIVERED', 'Delivered'),
    ('RECEIPT_CONFIRMED', 'Received'),
    ('CANCELLED', 'Cancelled'),
  ];

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final activeStatus = ref.watch(adminDonationsStatusFilterProvider);
    final donationsAsync = ref.watch(adminDonationsListProvider);

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            AppDimensions.screenPadding,
            AppDimensions.md,
            AppDimensions.screenPadding,
            AppDimensions.xs,
          ),
          child: TextField(
            controller: _searchCtrl,
            decoration: const InputDecoration(
              hintText: 'Search by donation code, donor, or NGO',
              prefixIcon: Icon(Icons.search_rounded),
            ),
            onChanged: (value) =>
                ref.read(adminDonationsSearchProvider.notifier).setSearch(value),
          ),
        ),
        SizedBox(
          height: 50,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.screenPadding,
              vertical: AppDimensions.xs,
            ),
            scrollDirection: Axis.horizontal,
            itemCount: _statuses.length,
            separatorBuilder: (_, __) => const SizedBox(width: AppDimensions.sm),
            itemBuilder: (context, index) {
              final (value, label) = _statuses[index];
              return ChoiceChip(
                label: Text(label),
                selected: activeStatus == value,
                onSelected: (_) => ref
                    .read(adminDonationsStatusFilterProvider.notifier)
                    .setStatus(value),
              );
            },
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(adminDonationsListProvider);
              await ref.read(adminDonationsListProvider.future);
            },
            child: donationsAsync.when(
              loading: () => const LoadingWidget(message: 'Loading donations...'),
              error: (err, _) => ErrorStateWidget(
                message: err.toString(),
                onRetry: () => ref.invalidate(adminDonationsListProvider),
              ),
              data: (donations) {
                if (donations.isEmpty) {
                  return ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.inventory_2_outlined,
                        title: 'No physical donations found',
                        subtitle:
                            'Submitted physical donations will appear here for monitoring.',
                      ),
                    ],
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  itemCount: donations.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(height: AppDimensions.sm),
                  itemBuilder: (context, index) {
                    final d = donations[index];
                    return AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  d.donationCode,
                                  style: AppTextStyles.titleMedium,
                                ),
                              ),
                              StatusBadge(
                                status: DonationStatus.fromApi(d.status),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.xs),
                          Text(
                            'Donor: ${d.donorName} -> NGO: ${d.ngoName}',
                            style: AppTextStyles.bodyMedium,
                          ),
                          if (d.itemSummary.isNotEmpty)
                            Text(
                              'Items: ${d.itemSummary}',
                              style: AppTextStyles.bodySmall,
                            ),
                          Text(
                            'Submitted: ${DateFormat.yMMMd().format(d.createdAt)}',
                            style: AppTextStyles.bodySmall,
                          ),
                        ],
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}
