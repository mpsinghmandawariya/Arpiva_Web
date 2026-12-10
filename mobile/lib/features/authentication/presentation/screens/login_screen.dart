import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/password_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../providers/auth_provider.dart';
import '../widgets/auth_mode_switcher.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifierController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _rememberMe = true;
  String _selectedRoleLabel = 'Donor';

  @override
  void dispose() {
    _identifierController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    ref.read(authProvider.notifier).clearError();
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    await ref.read(authProvider.notifier).login(
          identifier: _identifierController.text,
          password: _passwordController.text,
        );
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authProvider);

    return Scaffold(
      body: EnterpriseSplitAuthLayout(
        formCard: AppCard(
          padding: const EdgeInsets.all(AppDimensions.xl),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AuthModeSwitcher(
                  isLoginSelected: true,
                  onSelectLogin: () {},
                  onSelectRegister: () {
                    ref.read(authProvider.notifier).clearError();
                    context.go(AppRoutes.register);
                  },
                ),
                const SizedBox(height: AppDimensions.lg),
                const Text('Welcome back', style: AppTextStyles.headlineMedium),
                const SizedBox(height: AppDimensions.xs),
                const Text(
                  'Sign in to continue to your ARPIVA workspace.',
                  style: AppTextStyles.bodyMedium,
                ),
                const SizedBox(height: AppDimensions.lg),
                const Text('Workspace Role', style: AppTextStyles.labelSmall),
                const SizedBox(height: AppDimensions.sm),
                Wrap(
                  spacing: AppDimensions.sm,
                  children: ['Donor', 'NGO', 'Picker', 'Admin']
                      .map(
                        (role) => ChoiceChip(
                          label: Text(role),
                          selected: _selectedRoleLabel == role,
                          onSelected: (_) =>
                              setState(() => _selectedRoleLabel = role),
                          selectedColor: AppColors.primaryLight,
                          labelStyle: AppTextStyles.labelSmall.copyWith(
                            color: _selectedRoleLabel == role
                                ? AppColors.primary
                                : AppColors.textSecondary,
                          ),
                        ),
                      )
                      .toList(),
                ),
                if (_selectedRoleLabel != 'Donor') ...[
                  const SizedBox(height: AppDimensions.xs),
                  Text(
                    'Sign-in automatically routes to your verified $_selectedRoleLabel workspace.',
                    style: AppTextStyles.bodySmall,
                  ),
                ],
                const SizedBox(height: AppDimensions.lg),
                if (authState.errorMessage != null) ...[
                  AuthErrorBanner(message: authState.errorMessage!),
                  const SizedBox(height: AppDimensions.lg),
                ],
                CustomTextField(
                  label: 'Email or Mobile Number',
                  hintText: 'you@example.com or 9876543210',
                  controller: _identifierController,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  prefixIcon: Icons.person_outline_rounded,
                  validator: (value) {
                    if (value == null || value.trim().isEmpty) {
                      return 'Please enter your email or mobile number.';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: AppDimensions.lg),
                PasswordField(
                  controller: _passwordController,
                  textInputAction: TextInputAction.done,
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return 'Please enter your password.';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: AppDimensions.sm),
                Row(
                  children: [
                    Checkbox(
                      value: _rememberMe,
                      activeColor: AppColors.primary,
                      onChanged: (val) =>
                          setState(() => _rememberMe = val ?? true),
                    ),
                    const Expanded(
                      child: Text('Remember me', style: AppTextStyles.bodyMedium),
                    ),
                    TextButton(
                      onPressed: authState.isSubmitting
                          ? null
                          : () => context.push(AppRoutes.forgotPassword),
                      child: const Text('Forgot password?'),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.md),
                PrimaryButton(
                  label: 'Login',
                  isLoading: authState.isSubmitting,
                  onPressed: _submit,
                ),
                const SizedBox(height: AppDimensions.md),
                Wrap(
                  alignment: WrapAlignment.center,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    const Text(
                      "Don't have an account? ",
                      style: AppTextStyles.bodyMedium,
                    ),
                    TextButton(
                      onPressed: authState.isSubmitting
                          ? null
                          : () {
                              ref.read(authProvider.notifier).clearError();
                              context.go(AppRoutes.register);
                            },
                      child: const Text('Register'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
