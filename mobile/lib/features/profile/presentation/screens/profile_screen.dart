import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/profile_info_tile.dart';
import '../../../../core/widgets/secondary_button.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';

/// Donor Profile screen preserving every field from the user's sketch plus settings & privacy.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);
    final user = authState.user;
    final profile = user?.profile;

    final locationValue = [
      if (profile?.city != null && profile!.city!.isNotEmpty) profile.city!,
      if (profile?.village != null && profile!.village!.isNotEmpty) profile.village!,
    ].join(' / ');

    return Scaffold(
      appBar: AppBar(
        title: const Text('Profile'),
        actions: [
          IconButton(
            tooltip: 'Edit Profile',
            onPressed: () => context.push(AppRoutes.editProfile),
            icon: const Icon(Icons.edit_outlined),
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: AppDimensions.maxEnterpriseWidth),
            child: ListView(
              padding: const EdgeInsets.all(AppDimensions.screenPadding),
              children: [
                AppCard(
                  child: Row(
                    children: [
                      _ProfileAvatar(
                        imageUrl: profile?.profileImage,
                        fullName: user?.fullName ?? '',
                      ),
                      const SizedBox(width: AppDimensions.lg),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user?.fullName ?? 'Donor',
                              style: AppTextStyles.titleLarge,
                            ),
                            const SizedBox(height: 2),
                            Text(
                              user?.email ?? '',
                              style: AppTextStyles.bodyMedium,
                            ),
                            const SizedBox(height: AppDimensions.xs),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppDimensions.sm + 2,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.primaryLight,
                                borderRadius:
                                    BorderRadius.circular(AppDimensions.radiusPill),
                              ),
                              child: Text(
                                user?.role.label ?? 'Donor',
                                style: AppTextStyles.labelSmall.copyWith(
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppDimensions.sectionSpacing),
                AppCard(
                  padding: const EdgeInsets.symmetric(vertical: AppDimensions.sm),
                  child: Column(
                    children: [
                      ProfileInfoTile(
                        icon: Icons.person_outline_rounded,
                        label: 'Full Name',
                        value: user?.fullName ?? '',
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.phone_outlined,
                        label: 'Mobile Number',
                        value: user?.mobile ?? '',
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.pin_drop_outlined,
                        label: 'PIN Code',
                        value: profile?.pincode ?? '',
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.location_city_outlined,
                        label: 'City / Village',
                        value: locationValue,
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.bloodtype_outlined,
                        label: 'Blood Group (Optional)',
                        value: profile?.bloodGroup ?? '',
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.translate_rounded,
                        label: 'Language',
                        value: profile?.language ?? 'English',
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.info_outline_rounded,
                        label: 'About Us',
                        value: profile?.about ?? '',
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppDimensions.sectionSpacing),
                AppCard(
                  padding: const EdgeInsets.symmetric(vertical: AppDimensions.sm),
                  child: Column(
                    children: [
                      ProfileInfoTile(
                        icon: Icons.settings_outlined,
                        label: 'Account Settings',
                        value: 'Language, password recovery & status',
                        onTap: () => context.push(AppRoutes.accountSettings),
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.privacy_tip_outlined,
                        label: 'Privacy Information',
                        value: 'How your personal details are handled',
                        onTap: () => context.push(AppRoutes.privacyInfo),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppDimensions.sectionSpacing),
                SecondaryButton(
                  label: 'Edit Profile',
                  icon: Icons.edit_outlined,
                  onPressed: () => context.push(AppRoutes.editProfile),
                ),
                const SizedBox(height: AppDimensions.md),
                SecondaryButton(
                  label: 'Logout',
                  icon: Icons.logout_rounded,
                  destructive: true,
                  onPressed: authState.isSubmitting
                      ? null
                      : () async {
                          final confirmed = await ConfirmationDialog.show(
                            context,
                            title: 'Logout of ARPIVA?',
                            message:
                                'Your current session will be signed out on this device.',
                            confirmLabel: 'Logout',
                            destructive: true,
                          );
                          if (confirmed) {
                            await ref.read(authProvider.notifier).logout();
                          }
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

class _ProfileAvatar extends StatelessWidget {
  const _ProfileAvatar({
    required this.fullName,
    this.imageUrl,
  });

  final String fullName;
  final String? imageUrl;

  @override
  Widget build(BuildContext context) {
    final initial = fullName.trim().isNotEmpty ? fullName.trim()[0].toUpperCase() : 'A';
    if (imageUrl != null && imageUrl!.isNotEmpty) {
      return ClipOval(
        child: Image.network(
          imageUrl!,
          width: 60,
          height: 60,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => _InitialsAvatar(initial: initial),
        ),
      );
    }
    return _InitialsAvatar(initial: initial);
  }
}

class _InitialsAvatar extends StatelessWidget {
  const _InitialsAvatar({required this.initial});

  final String initial;

  @override
  Widget build(BuildContext context) {
    return CircleAvatar(
      radius: 30,
      backgroundColor: AppColors.primary,
      child: Text(
        initial,
        style: AppTextStyles.headlineMedium.copyWith(
          color: AppColors.textOnPrimary,
        ),
      ),
    );
  }
}
