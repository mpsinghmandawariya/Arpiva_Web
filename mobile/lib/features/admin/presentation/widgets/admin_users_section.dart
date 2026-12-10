import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../domain/entities/admin_entities.dart';
import '../providers/admin_panel_provider.dart';

class AdminUsersSection extends ConsumerStatefulWidget {
  const AdminUsersSection({super.key});

  @override
  ConsumerState<AdminUsersSection> createState() => _AdminUsersSectionState();
}

class _AdminUsersSectionState extends ConsumerState<AdminUsersSection> {
  final _searchCtrl = TextEditingController();
  bool _isMutating = false;

  static const _roles = [
    ('ALL', 'All Roles'),
    ('DONOR', 'Donor'),
    ('NGO', 'NGO'),
    ('PICKER', 'Picker'),
    ('ADMIN', 'Admin'),
  ];

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _toggleUserStatus(AdminUserEntity user) async {
    final suspending = user.active;
    final reason = await ConfirmationDialog.promptText(
      context,
      title: suspending ? 'Suspend Account?' : 'Activate Account?',
      subtitle: suspending
          ? 'Suspend ${user.fullName} (${user.email}). Donation and financial records are preserved.'
          : 'Reactivate ${user.fullName} (${user.email}).',
      fieldLabel: 'Reason',
      hintText: suspending
          ? 'e.g., Repeated policy violation'
          : 'e.g., Issue resolved after review',
      confirmLabel: suspending ? 'Suspend' : 'Activate',
      destructive: suspending,
    );

    if (reason == null || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(adminPanelRemoteDataSourceProvider).updateUserStatus(
            userId: user.id,
            active: !user.active,
            reason: reason,
          );
      ref.invalidate(adminUsersProvider);
      ref.invalidate(adminAuditLogsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(
          SnackBar(
            content: Text(
              '${user.fullName} ${suspending ? 'suspended' : 'activated'}.',
            ),
          ),
        );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final selectedRole = ref.watch(adminUsersRoleFilterProvider);
    final usersAsync = ref.watch(adminUsersProvider);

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
            decoration: InputDecoration(
              hintText: 'Search users by name, email, or mobile',
              prefixIcon: const Icon(Icons.search_rounded),
              suffixIcon: _searchCtrl.text.isEmpty
                  ? null
                  : IconButton(
                      icon: const Icon(Icons.clear_rounded),
                      onPressed: () {
                        _searchCtrl.clear();
                        ref.read(adminUsersSearchProvider.notifier).setSearch('');
                      },
                    ),
            ),
            onChanged: (value) =>
                ref.read(adminUsersSearchProvider.notifier).setSearch(value),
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
            itemCount: _roles.length,
            separatorBuilder: (_, __) => const SizedBox(width: AppDimensions.sm),
            itemBuilder: (context, index) {
              final (value, label) = _roles[index];
              return ChoiceChip(
                label: Text(label),
                selected: selectedRole == value,
                onSelected: (_) =>
                    ref.read(adminUsersRoleFilterProvider.notifier).setRole(value),
              );
            },
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(adminUsersProvider);
              await ref.read(adminUsersProvider.future);
            },
            child: usersAsync.when(
              loading: () => const LoadingWidget(message: 'Loading users...'),
              error: (err, _) => ErrorStateWidget(
                message: err.toString(),
                onRetry: () => ref.invalidate(adminUsersProvider),
              ),
              data: (users) {
                if (users.isEmpty) {
                  return ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.people_outline_rounded,
                        title: 'No matching users',
                        subtitle: 'Try adjusting your search or role filter.',
                      ),
                    ],
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  itemCount: users.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(height: AppDimensions.sm),
                  itemBuilder: (context, index) {
                    final user = users[index];
                    return AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  user.fullName,
                                  style: AppTextStyles.titleMedium,
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: AppDimensions.sm,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: user.active
                                      ? AppColors.successLight
                                      : AppColors.errorLight,
                                  borderRadius: BorderRadius.circular(
                                    AppDimensions.radiusPill,
                                  ),
                                ),
                                child: Text(
                                  '${user.role} • ${user.active ? 'Active' : 'Suspended'}',
                                  style: AppTextStyles.labelSmall.copyWith(
                                    color: user.active
                                        ? AppColors.success
                                        : AppColors.error,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.xs),
                          Text(
                            '${user.email}${user.mobile != null ? ' • ${user.mobile}' : ''}',
                            style: AppTextStyles.bodySmall,
                          ),
                          Text(
                            'Donations submitted: ${user.donationCount}',
                            style: AppTextStyles.bodySmall,
                          ),
                          if (!user.active &&
                              user.suspensionReason?.isNotEmpty == true)
                            Text(
                              'Suspension reason: ${user.suspensionReason}',
                              style: AppTextStyles.bodySmall.copyWith(
                                color: AppColors.error,
                              ),
                            ),
                          const SizedBox(height: AppDimensions.sm),
                          Align(
                            alignment: Alignment.centerRight,
                            child: OutlinedButton(
                              onPressed: _isMutating
                                  ? null
                                  : () => _toggleUserStatus(user),
                              child: Text(
                                user.active ? 'Suspend Account' : 'Activate Account',
                              ),
                            ),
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
