import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/profile_info_tile.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';

class AccountSettingsScreen extends ConsumerWidget {
  const AccountSettingsScreen({super.key});

  static const _supportedLanguages = ['English', 'Hindi'];

  Future<void> _changeLanguage(
    BuildContext context,
    WidgetRef ref,
    String currentLanguage,
  ) async {
    final chosen = await showDialog<String>(
      context: context,
      builder: (context) => SimpleDialog(
        title: const Text('Select Language'),
        children: _supportedLanguages
            .map(
              (lang) => RadioListTile<String>(
                title: Text(lang),
                value: lang,
                groupValue: currentLanguage,
                activeColor: AppColors.primary,
                onChanged: (val) => Navigator.of(context).pop(val),
              ),
            )
            .toList(),
      ),
    );

    if (chosen != null && chosen != currentLanguage) {
      final ok = await ref
          .read(authProvider.notifier)
          .updateProfile(language: chosen);
      if (ok && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Language updated to $chosen.')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    final language = user?.profile?.language ?? 'English';

    return Scaffold(
      appBar: AppBar(title: const Text('Account Settings')),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: AppDimensions.maxWizardWidth),
            child: ListView(
              padding: const EdgeInsets.all(AppDimensions.screenPadding),
              children: [
                AppCard(
                  padding: const EdgeInsets.symmetric(vertical: AppDimensions.sm),
                  child: Column(
                    children: [
                      ProfileInfoTile(
                        icon: Icons.translate_rounded,
                        label: 'Preferred Language',
                        value: language,
                        onTap: () => _changeLanguage(context, ref, language),
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.lock_reset_rounded,
                        label: 'Password & Recovery',
                        value: 'Update password via verification flow',
                        onTap: () => context.push(AppRoutes.forgotPassword),
                      ),
                      const Divider(height: 1),
                      ProfileInfoTile(
                        icon: Icons.verified_user_outlined,
                        label: 'Account Status',
                        value: (user?.active ?? true) ? 'Active' : 'Inactive',
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppDimensions.md),
                const AppCard(
                  backgroundColor: AppColors.surfaceVariant,
                  child: Text(
                    'Push notification preferences will be configurable once notification delivery is enabled in Phase 7.',
                    style: AppTextStyles.bodyMedium,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
