import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/primary_button.dart';

/// Verification interface matching the user's sketch without claiming external SMS/email delivery.
class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    required this.identifier,
    this.message,
    this.externalDeliveryConfigured = false,
    this.devOnlyResetToken,
    super.key,
  });

  final String identifier;
  final String? message;
  final bool externalDeliveryConfigured;
  final String? devOnlyResetToken;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _tokenController;

  @override
  void initState() {
    super.initState();
    _tokenController = TextEditingController();
  }

  @override
  void dispose() {
    _tokenController.dispose();
    super.dispose();
  }

  void _proceed() {
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    context.push(
      AppRoutes.resetPassword,
      extra: {
        'identifier': widget.identifier,
        'token': _tokenController.text.trim(),
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Verification')),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(AppDimensions.xl),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 580),
              child: AppCard(
                padding: const EdgeInsets.all(AppDimensions.xl),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text('Verify Reset Code', style: AppTextStyles.headlineMedium),
                      const SizedBox(height: AppDimensions.xs),
                      Text(
                        widget.message ??
                            'Enter the verification code for ${widget.identifier}.',
                        style: AppTextStyles.bodyMedium,
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      if (!widget.externalDeliveryConfigured)
                        Container(
                          padding: const EdgeInsets.all(AppDimensions.md),
                          decoration: BoxDecoration(
                            color: AppColors.accentLight,
                            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                            border: Border.all(color: AppColors.accent),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Local Development Verification Mode',
                                style: AppTextStyles.labelLarge.copyWith(
                                  color: AppColors.accentDark,
                                ),
                              ),
                              const SizedBox(height: AppDimensions.xs),
                              const Text(
                                'No external email or SMS provider is configured in MVP. No real message was sent.',
                                style: AppTextStyles.bodySmall,
                              ),
                              if (widget.devOnlyResetToken != null &&
                                  widget.devOnlyResetToken!.isNotEmpty) ...[
                                const SizedBox(height: AppDimensions.sm),
                                Text(
                                  'Dev-only reset token:',
                                  style: AppTextStyles.labelSmall.copyWith(
                                    color: AppColors.textPrimary,
                                  ),
                                ),
                                SelectableText(
                                  widget.devOnlyResetToken!,
                                  style: AppTextStyles.bodySmall.copyWith(
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.primary,
                                  ),
                                ),
                                TextButton(
                                  onPressed: () {
                                    _tokenController.text = widget.devOnlyResetToken!;
                                  },
                                  child: const Text('Fill dev token'),
                                ),
                              ],
                            ],
                          ),
                        ),
                      const SizedBox(height: AppDimensions.lg),
                      CustomTextField(
                        label: 'Verification / Reset Code',
                        hintText: 'Paste your single-use reset token',
                        controller: _tokenController,
                        prefixIcon: Icons.verified_user_outlined,
                        validator: (value) {
                          if (value == null || value.trim().length < 6) {
                            return 'Please enter a valid reset code.';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      PrimaryButton(
                        label: 'Continue',
                        onPressed: _proceed,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
