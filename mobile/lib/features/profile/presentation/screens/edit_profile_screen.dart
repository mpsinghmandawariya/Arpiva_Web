import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../../authentication/presentation/widgets/auth_mode_switcher.dart';

class EditProfileScreen extends ConsumerStatefulWidget {
  const EditProfileScreen({super.key});

  @override
  ConsumerState<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends ConsumerState<EditProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameController;
  late final TextEditingController _mobileController;
  late final TextEditingController _pincodeController;
  late final TextEditingController _cityController;
  late final TextEditingController _villageController;
  late final TextEditingController _bloodGroupController;
  late final TextEditingController _languageController;
  late final TextEditingController _aboutController;

  static final _mobileRegex = RegExp(r'^\+?[0-9]{10,15}$');
  static final _pincodeRegex = RegExp(r'^[0-9]{4,10}$');

  @override
  void initState() {
    super.initState();
    final user = ref.read(authProvider).user;
    final profile = user?.profile;

    _nameController = TextEditingController(text: user?.fullName ?? '');
    _mobileController = TextEditingController(text: user?.mobile ?? '');
    _pincodeController = TextEditingController(text: profile?.pincode ?? '');
    _cityController = TextEditingController(text: profile?.city ?? '');
    _villageController = TextEditingController(text: profile?.village ?? '');
    _bloodGroupController = TextEditingController(text: profile?.bloodGroup ?? '');
    _languageController = TextEditingController(text: profile?.language ?? 'English');
    _aboutController = TextEditingController(text: profile?.about ?? '');
  }

  @override
  void dispose() {
    _nameController.dispose();
    _mobileController.dispose();
    _pincodeController.dispose();
    _cityController.dispose();
    _villageController.dispose();
    _bloodGroupController.dispose();
    _languageController.dispose();
    _aboutController.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    ref.read(authProvider.notifier).clearError();
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    final success = await ref.read(authProvider.notifier).updateProfile(
          fullName: _nameController.text,
          mobile: _mobileController.text,
          pincode: _pincodeController.text.trim().isEmpty
              ? null
              : _pincodeController.text.trim(),
          city: _cityController.text,
          village: _villageController.text,
          bloodGroup: _bloodGroupController.text,
          language: _languageController.text,
          about: _aboutController.text,
        );

    if (success && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile updated successfully.')),
      );
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Edit Profile')),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(AppDimensions.screenPadding),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: AppDimensions.maxWizardWidth),
              child: AppCard(
                padding: const EdgeInsets.all(AppDimensions.xl),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (authState.errorMessage != null) ...[
                        AuthErrorBanner(message: authState.errorMessage!),
                        const SizedBox(height: AppDimensions.lg),
                      ],
                      CustomTextField(
                        label: 'Full Name',
                        controller: _nameController,
                        prefixIcon: Icons.person_outline_rounded,
                        validator: (value) {
                          if (value == null || value.trim().length < 2) {
                            return 'Name must be at least 2 characters.';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'Mobile Number',
                        controller: _mobileController,
                        keyboardType: TextInputType.phone,
                        prefixIcon: Icons.phone_outlined,
                        validator: (value) {
                          final trimmed = value?.trim() ?? '';
                          if (trimmed.isNotEmpty && !_mobileRegex.hasMatch(trimmed)) {
                            return 'Enter a valid 10 to 15 digit mobile number.';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'PIN Code',
                        controller: _pincodeController,
                        keyboardType: TextInputType.number,
                        prefixIcon: Icons.pin_drop_outlined,
                        validator: (value) {
                          final trimmed = value?.trim() ?? '';
                          if (trimmed.isNotEmpty && !_pincodeRegex.hasMatch(trimmed)) {
                            return 'PIN code must be 4 to 10 digits.';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'City',
                        controller: _cityController,
                        prefixIcon: Icons.location_city_outlined,
                      ),
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'Village / Locality (Optional)',
                        controller: _villageController,
                        prefixIcon: Icons.home_outlined,
                      ),
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'Blood Group (Optional)',
                        hintText: 'e.g. O+, A+, B+',
                        controller: _bloodGroupController,
                        prefixIcon: Icons.bloodtype_outlined,
                      ),
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'Preferred Language',
                        controller: _languageController,
                        prefixIcon: Icons.translate_rounded,
                      ),
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'About / Bio (Optional)',
                        controller: _aboutController,
                        maxLines: 3,
                        prefixIcon: Icons.info_outline_rounded,
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      PrimaryButton(
                        label: 'Save Profile',
                        isLoading: authState.isSubmitting,
                        onPressed: _save,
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
