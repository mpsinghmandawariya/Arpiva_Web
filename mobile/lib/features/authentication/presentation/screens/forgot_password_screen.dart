import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../providers/auth_provider.dart';
import '../widgets/auth_mode_switcher.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifierController = TextEditingController();
  bool _isSubmitting = false;
  String? _errorMessage;

  @override
  void dispose() {
    _identifierController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _errorMessage = null);
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() => _isSubmitting = true);
    try {
      final result = await ref.read(authProvider.notifier).requestPasswordReset(
            identifier: _identifierController.text,
          );
      if (!mounted) return;
      context.push(
        AppRoutes.otpVerification,
        extra: {
          'identifier': _identifierController.text.trim(),
          'message': result.message,
          'externalDeliveryConfigured': result.externalDeliveryConfigured,
          'devOnlyResetToken': result.devOnlyResetToken,
        },
      );
    } on Failure catch (failure) {
      setState(() => _errorMessage = failure.message);
    } catch (e) {
      setState(() => _errorMessage = e.toString());
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Forgot Password')),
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
                      const Icon(
                        Icons.lock_reset_rounded,
                        size: 44,
                        color: AppColors.primary,
                      ),
                      const SizedBox(height: AppDimensions.md),
                      const Text(
                        'Reset your password',
                        style: AppTextStyles.headlineMedium,
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: AppDimensions.xs),
                      const Text(
                        'Enter your registered email or mobile number to prepare a single-use password reset code.',
                        style: AppTextStyles.bodyMedium,
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      if (_errorMessage != null) ...[
                        AuthErrorBanner(message: _errorMessage!),
                        const SizedBox(height: AppDimensions.lg),
                      ],
                      CustomTextField(
                        label: 'Registered Email or Mobile',
                        hintText: 'you@example.com or 9876543210',
                        controller: _identifierController,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.done,
                        prefixIcon: Icons.mark_email_read_outlined,
                        validator: (value) {
                          if (value == null || value.trim().length < 3) {
                            return 'Please enter your registered email or mobile.';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      PrimaryButton(
                        label: 'Request Reset Code',
                        isLoading: _isSubmitting,
                        onPressed: _submit,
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
