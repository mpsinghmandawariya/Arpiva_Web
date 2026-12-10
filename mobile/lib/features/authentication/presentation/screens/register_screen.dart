import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../shared/enums/user_role.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/password_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../providers/auth_provider.dart';
import '../widgets/auth_mode_switcher.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _fullNameController = TextEditingController();
  final _emailController = TextEditingController();
  final _mobileController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  bool _acceptedTerms = false;
  UserRole _selectedRole = UserRole.donor;

  static final _emailRegex = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
  static final _mobileRegex = RegExp(r'^\+?[0-9]{10,15}$');
  static final _strongPasswordRegex = RegExp(r'^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$');

  @override
  void dispose() {
    _fullNameController.dispose();
    _emailController.dispose();
    _mobileController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    ref.read(authProvider.notifier).clearError();
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }
    if (!_acceptedTerms) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please accept the Terms and Conditions to continue.'),
        ),
      );
      return;
    }

    await ref.read(authProvider.notifier).register(
          fullName: _fullNameController.text,
          email: _emailController.text,
          mobile: _mobileController.text,
          password: _passwordController.text,
          role: _selectedRole,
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
                  isLoginSelected: false,
                  onSelectLogin: () {
                    ref.read(authProvider.notifier).clearError();
                    context.go(AppRoutes.login);
                  },
                  onSelectRegister: () {},
                ),
                const SizedBox(height: AppDimensions.lg),
                Text(
                  'Create ${_selectedRole.label} Account',
                  style: AppTextStyles.headlineMedium,
                ),
                const SizedBox(height: AppDimensions.xs),
                const Text(
                  'Join ARPIVA to list items and track every donation transparently.',
                  style: AppTextStyles.bodyMedium,
                ),
                          const SizedBox(height: AppDimensions.lg),
                          if (authState.errorMessage != null) ...[
                            AuthErrorBanner(message: authState.errorMessage!),
                            const SizedBox(height: AppDimensions.lg),
                          ],
                          const Text('Register as', style: AppTextStyles.labelSmall),
                          const SizedBox(height: AppDimensions.sm),
                          Wrap(
                            spacing: AppDimensions.sm,
                            children: [
                              UserRole.donor,
                              UserRole.ngo,
                              UserRole.picker,
                            ]
                                .map(
                                  (role) => ChoiceChip(
                                    label: Text(role.label),
                                    selected: _selectedRole == role,
                                    selectedColor: AppColors.primaryLight,
                                    onSelected: (_) =>
                                        setState(() => _selectedRole = role),
                                  ),
                                )
                                .toList(),
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            label: 'Full Name',
                            hintText: 'Enter your full name',
                            controller: _fullNameController,
                            textInputAction: TextInputAction.next,
                            prefixIcon: Icons.person_outline_rounded,
                            validator: (value) {
                              if (value == null || value.trim().length < 2) {
                                return 'Please enter at least 2 characters for your name.';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            label: 'Email Address',
                            hintText: 'you@example.com',
                            controller: _emailController,
                            keyboardType: TextInputType.emailAddress,
                            textInputAction: TextInputAction.next,
                            prefixIcon: Icons.email_outlined,
                            validator: (value) {
                              final trimmed = value?.trim() ?? '';
                              if (trimmed.isEmpty || !_emailRegex.hasMatch(trimmed)) {
                                return 'Please enter a valid email address.';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            label: 'Mobile Number',
                            hintText: '10-digit mobile number',
                            controller: _mobileController,
                            keyboardType: TextInputType.phone,
                            textInputAction: TextInputAction.next,
                            prefixIcon: Icons.phone_outlined,
                            validator: (value) {
                              final trimmed = value?.trim() ?? '';
                              if (trimmed.isEmpty || !_mobileRegex.hasMatch(trimmed)) {
                                return 'Enter a valid 10 to 15 digit mobile number.';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: AppDimensions.md),
                          PasswordField(
                            label: 'Password',
                            hintText: 'Min 8 chars, upper, lower & number',
                            controller: _passwordController,
                            textInputAction: TextInputAction.next,
                            validator: (value) {
                              if (value == null || !_strongPasswordRegex.hasMatch(value)) {
                                return 'Use 8+ chars with uppercase, lowercase, and a number.';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: AppDimensions.md),
                          PasswordField(
                            label: 'Confirm Password',
                            hintText: 'Re-enter your password',
                            controller: _confirmPasswordController,
                            textInputAction: TextInputAction.done,
                            validator: (value) {
                              if (value != _passwordController.text) {
                                return 'Passwords do not match.';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          CheckboxListTile(
                            value: _acceptedTerms,
                            activeColor: AppColors.primary,
                            contentPadding: EdgeInsets.zero,
                            controlAffinity: ListTileControlAffinity.leading,
                            title: const Text(
                              'I agree to ARPIVA Terms & Privacy guidelines',
                              style: AppTextStyles.bodyMedium,
                            ),
                            onChanged: (value) =>
                                setState(() => _acceptedTerms = value ?? false),
                          ),
                          const SizedBox(height: AppDimensions.md),
                          PrimaryButton(
                            label: 'Register',
                            isLoading: authState.isSubmitting,
                            onPressed: _submit,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          Wrap(
                            alignment: WrapAlignment.center,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              const Text(
                                'Already registered? ',
                                style: AppTextStyles.bodyMedium,
                              ),
                              TextButton(
                                onPressed: authState.isSubmitting
                                    ? null
                                    : () {
                                        ref.read(authProvider.notifier).clearError();
                                        context.go(AppRoutes.login);
                                      },
                                child: const Text('Login'),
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
