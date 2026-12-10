import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../domain/entities/picker_entities.dart';
import '../providers/picker_provider.dart';

/// Registration and identity document upload screen for Picker accounts.
class PickerRegistrationScreen extends ConsumerStatefulWidget {
  const PickerRegistrationScreen({super.key});

  @override
  ConsumerState<PickerRegistrationScreen> createState() =>
      _PickerRegistrationScreenState();
}

class _PickerRegistrationScreenState
    extends ConsumerState<PickerRegistrationScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _mobileCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _pincodeCtrl = TextEditingController();

  String _docType = 'IDENTITY_PROOF';
  bool _isSaving = false;
  bool _isUploading = false;
  bool _initialized = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _mobileCtrl.dispose();
    _addressCtrl.dispose();
    _cityCtrl.dispose();
    _pincodeCtrl.dispose();
    super.dispose();
  }

  void _populate(PickerProfileEntity? profile) {
    if (_initialized) return;
    _initialized = true;
    if (profile != null) {
      _nameCtrl.text = profile.fullName;
      _mobileCtrl.text = profile.mobile;
      _addressCtrl.text = profile.addressLine;
      _cityCtrl.text = profile.city;
      _pincodeCtrl.text = profile.pincode;
    } else {
      final user = ref.read(authProvider).user;
      _nameCtrl.text = user?.fullName ?? '';
      _mobileCtrl.text = user?.mobile ?? '';
    }
  }

  Future<void> _submit(PickerProfileEntity? existing) async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _isSaving = true);
    try {
      final repo = ref.read(pickerRepositoryProvider);
      if (existing == null) {
        await repo.registerPicker(
          fullName: _nameCtrl.text.trim(),
          mobile: _mobileCtrl.text.trim(),
          addressLine: _addressCtrl.text.trim(),
          city: _cityCtrl.text.trim(),
          pincode: _pincodeCtrl.text.trim(),
        );
      } else {
        await repo.updateMyProfile(
          fullName: _nameCtrl.text.trim(),
          mobile: _mobileCtrl.text.trim(),
          addressLine: _addressCtrl.text.trim(),
          city: _cityCtrl.text.trim(),
          pincode: _pincodeCtrl.text.trim(),
        );
      }

      ref.invalidate(myPickerProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            existing == null
                ? 'Picker profile registered for verification.'
                : 'Picker profile updated.',
          ),
        ),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _uploadDocument() async {
    final picker = ImagePicker();
    final file = await picker.pickImage(source: ImageSource.gallery);
    if (file == null) return;

    setState(() => _isUploading = true);
    try {
      final bytes = await file.readAsBytes();
      await ref.read(pickerRepositoryProvider).uploadDocument(
            documentType: _docType,
            filePath: file.path,
            bytes: bytes,
            filename: file.name,
          );
      ref.invalidate(myPickerProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Identity document uploaded.')),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isUploading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(myPickerProfileProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Picker Registration & ID')),
      body: profileAsync.when(
        loading: () => const LoadingWidget(message: 'Loading profile...'),
        error: (err, _) => Center(child: Text(err.toString())),
        data: (profile) {
          _populate(profile);

          return SingleChildScrollView(
            padding: AppBreakpoints.pagePadding(context),
            child: ResponsivePageContainer(
              maxWidth: AppDimensions.maxWizardWidth,
              child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          profile == null
                              ? 'Picker Profile Details'
                              : 'Update Picker Details',
                          style: AppTextStyles.titleLarge,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Full Name',
                          controller: _nameCtrl,
                          hintText: 'Enter full legal name',
                          validator: (v) => v == null || v.trim().length < 2
                              ? 'Enter your full name'
                              : null,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Mobile Number',
                          controller: _mobileCtrl,
                          keyboardType: TextInputType.phone,
                          hintText: '10-digit mobile number',
                          validator: (v) => v == null || v.trim().length < 10
                              ? 'Enter a valid 10-digit mobile number'
                              : null,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Address Line',
                          controller: _addressCtrl,
                          maxLines: 2,
                          hintText: 'House / street address',
                          validator: (v) => v == null || v.trim().length < 5
                              ? 'Enter street address'
                              : null,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'City',
                          controller: _cityCtrl,
                          hintText: 'e.g., Jaipur',
                          validator: (v) => v == null || v.trim().length < 2
                              ? 'Enter city'
                              : null,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'PIN Code',
                          controller: _pincodeCtrl,
                          keyboardType: TextInputType.number,
                          hintText: 'e.g., 302001',
                          validator: (v) => v == null || v.trim().length < 4
                              ? 'Enter valid PIN code'
                              : null,
                        ),
                        const SizedBox(height: AppDimensions.xl),
                        PrimaryButton(
                          label: profile == null
                              ? 'Submit Picker Profile'
                              : 'Save Changes',
                          isLoading: _isSaving,
                          onPressed: () => _submit(profile),
                        ),
                      ],
                    ),
                  ),
                  if (profile != null) ...[
                    const SizedBox(height: AppDimensions.lg),
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text(
                            'Upload Verification Document',
                            style: AppTextStyles.titleMedium,
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          DropdownButtonFormField<String>(
                            initialValue: _docType,
                            isExpanded: true,
                            decoration:
                                const InputDecoration(labelText: 'Document Type'),
                            items: const [
                              DropdownMenuItem(
                                value: 'IDENTITY_PROOF',
                                child: Text('Government Identity Proof'),
                              ),
                              DropdownMenuItem(
                                value: 'DRIVING_LICENSE',
                                child: Text('Driving License'),
                              ),
                            ],
                            onChanged: (value) {
                              if (value != null) setState(() => _docType = value);
                            },
                          ),
                          const SizedBox(height: AppDimensions.md),
                          if (profile.documents.isNotEmpty) ...[
                            ...profile.documents.map(
                              (doc) => Padding(
                                padding: const EdgeInsets.only(bottom: 4),
                                child: Text(
                                  '• ${doc.originalFilename} (${doc.verificationStatus.label})',
                                  style: AppTextStyles.bodySmall,
                                ),
                              ),
                            ),
                            const SizedBox(height: AppDimensions.sm),
                          ],
                          PrimaryButton(
                            label: 'Upload Identity Document',
                            icon: Icons.upload_file_rounded,
                            isLoading: _isUploading,
                            onPressed: _uploadDocument,
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
            ),
          );
        },
      ),
    );
  }
}
