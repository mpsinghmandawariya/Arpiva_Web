import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';

class PrivacyInfoScreen extends StatelessWidget {
  const PrivacyInfoScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Privacy Information')),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: AppDimensions.maxWizardWidth),
            child: ListView(
              padding: const EdgeInsets.all(AppDimensions.screenPadding),
              children: const [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.privacy_tip_outlined, color: AppColors.primary),
                          SizedBox(width: AppDimensions.sm),
                          Text('How ARPIVA Protects Your Data',
                              style: AppTextStyles.titleLarge),
                        ],
                      ),
                      SizedBox(height: AppDimensions.md),
                      _PrivacyPoint(
                        title: 'Only Necessary Details',
                        body:
                            'Optional profile fields such as blood group, village, and bio are never required to make a donation.',
                      ),
                      _PrivacyPoint(
                        title: 'Secure Authentication',
                        body:
                            'Passwords are hashed with Argon2id on the backend, and session tokens are stored in encrypted device storage.',
                      ),
                      _PrivacyPoint(
                        title: 'Transparent Donation Records',
                        body:
                            'Your address and contact details are shared only for authorized pickup coordination once an NGO accepts your donation.',
                      ),
                    ],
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

class _PrivacyPoint extends StatelessWidget {
  const _PrivacyPoint({required this.title, required this.body});

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppDimensions.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: AppTextStyles.titleMedium),
          const SizedBox(height: 2),
          Text(body, style: AppTextStyles.bodyMedium),
        ],
      ),
    );
  }
}
