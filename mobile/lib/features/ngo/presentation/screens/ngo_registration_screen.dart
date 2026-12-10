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
import '../../../donation/presentation/providers/donation_flow_provider.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

/// Registration and profile editing form for NGOs, including document upload.
class NgoRegistrationScreen extends ConsumerStatefulWidget {
  const NgoRegistrationScreen({super.key});

  @override
  ConsumerState<NgoRegistrationScreen> createState() =>
      _NgoRegistrationScreenState();
}

class _NgoRegistrationScreenState extends ConsumerState<NgoRegistrationScreen> {
  final _formKey = GlobalKey<FormState>();
  final _orgNameCtrl = TextEditingController();
  final _regNumberCtrl = TextEditingController();
  final _descriptionCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _contactPersonCtrl = TextEditingController();
  final _contactEmailCtrl = TextEditingController();
  final _contactPhoneCtrl = TextEditingController();

  final Set<String> _selectedCategories = {};
  String _selectedDocType = 'REGISTRATION_CERTIFICATE';
  bool _isSaving = false;
  bool _isUploadingDoc = false;
  bool _initializedFromProfile = false;

  static const _fallbackCategories = [
    'Clothes',
    'Food',
    'Books',
    'Stationery',
    'Toys',
    'Daily-use essentials',
    'Household items',
    'Educational materials',
  ];

  @override
  void dispose() {
    _orgNameCtrl.dispose();
    _regNumberCtrl.dispose();
    _descriptionCtrl.dispose();
    _locationCtrl.dispose();
    _addressCtrl.dispose();
    _contactPersonCtrl.dispose();
    _contactEmailCtrl.dispose();
    _contactPhoneCtrl.dispose();
    super.dispose();
  }

  void _populateIfNeeded(MyNgoProfileEntity? profile) {
    if (_initializedFromProfile || profile == null) return;
    _initializedFromProfile = true;
    _orgNameCtrl.text = profile.organizationName;
    _regNumberCtrl.text = profile.registrationNumber ?? '';
    _descriptionCtrl.text = profile.description;
    _locationCtrl.text = profile.location;
    _addressCtrl.text = profile.address ?? '';
    _contactPersonCtrl.text = profile.contactPerson ?? '';
    _contactEmailCtrl.text = profile.contactEmail ?? '';
    _contactPhoneCtrl.text = profile.contactPhone ?? '';
    _selectedCategories
      ..clear()
      ..addAll(profile.acceptedCategories);
  }

  Future<void> _submit(MyNgoProfileEntity? existing) async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (_selectedCategories.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select at least one accepted donation category.'),
        ),
      );
      return;
    }

    setState(() => _isSaving = true);
    try {
      final repo = ref.read(ngoManagementRepositoryProvider);
      if (existing == null) {
        await repo.registerNgo(
          organizationName: _orgNameCtrl.text.trim(),
          registrationNumber: _regNumberCtrl.text.trim().isEmpty
              ? null
              : _regNumberCtrl.text.trim(),
          description: _descriptionCtrl.text.trim(),
          location: _locationCtrl.text.trim(),
          addressText: _addressCtrl.text.trim().isEmpty
              ? null
              : _addressCtrl.text.trim(),
          contactPerson: _contactPersonCtrl.text.trim().isEmpty
              ? null
              : _contactPersonCtrl.text.trim(),
          contactEmail: _contactEmailCtrl.text.trim().isEmpty
              ? null
              : _contactEmailCtrl.text.trim(),
          contactPhone: _contactPhoneCtrl.text.trim().isEmpty
              ? null
              : _contactPhoneCtrl.text.trim(),
          acceptedCategories: _selectedCategories.toList(),
        );
      } else {
        await repo.updateMyNgo(
          organizationName: _orgNameCtrl.text.trim(),
          description: _descriptionCtrl.text.trim(),
          location: _locationCtrl.text.trim(),
          addressText: _addressCtrl.text.trim().isEmpty
              ? null
              : _addressCtrl.text.trim(),
          contactPerson: _contactPersonCtrl.text.trim().isEmpty
              ? null
              : _contactPersonCtrl.text.trim(),
          contactEmail: _contactEmailCtrl.text.trim().isEmpty
              ? null
              : _contactEmailCtrl.text.trim(),
          contactPhone: _contactPhoneCtrl.text.trim().isEmpty
              ? null
              : _contactPhoneCtrl.text.trim(),
          acceptedCategories: _selectedCategories.toList(),
        );
      }

      ref.invalidate(myNgoProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            existing == null
                ? 'NGO profile submitted for admin verification.'
                : 'NGO profile updated.',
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

  Future<void> _pickAndUploadDocument() async {
    final picker = ImagePicker();
    final file = await picker.pickImage(source: ImageSource.gallery);
    if (file == null) return;

    setState(() => _isUploadingDoc = true);
    try {
      final bytes = await file.readAsBytes();
      await ref.read(ngoManagementRepositoryProvider).uploadDocument(
            documentType: _selectedDocType,
            filePath: file.path,
            bytes: bytes,
            filename: file.name,
          );
      ref.invalidate(myNgoProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Verification document uploaded.')),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isUploadingDoc = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(myNgoProfileProvider);
    final categoriesAsync = ref.watch(donationCategoriesProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('NGO Profile & Verification')),
      body: profileAsync.when(
        loading: () => const LoadingWidget(message: 'Loading NGO profile...'),
        error: (err, _) => Center(child: Text(err.toString())),
        data: (profile) {
          _populateIfNeeded(profile);
          final categoryNames = categoriesAsync.maybeWhen(
            data: (cats) =>
                cats.isNotEmpty ? cats.map((c) => c.name).toList() : _fallbackCategories,
            orElse: () => _fallbackCategories,
          );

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
                              ? 'Register Organization'
                              : 'Update Organization Details',
                          style: AppTextStyles.titleLarge,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Organization Name',
                          controller: _orgNameCtrl,
                          hintText: 'e.g., Hope Hands Foundation',
                          validator: (v) =>
                              v == null || v.trim().length < 2
                                  ? 'Enter organization name'
                                  : null,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        if (profile == null) ...[
                          CustomTextField(
                            label: 'Registration Number (Optional)',
                            controller: _regNumberCtrl,
                            hintText: 'e.g., NGO-2026-101',
                          ),
                          const SizedBox(height: AppDimensions.md),
                        ],
                        CustomTextField(
                          label: 'City / Location',
                          controller: _locationCtrl,
                          hintText: 'e.g., Jaipur, Rajasthan',
                          validator: (v) =>
                              v == null || v.trim().length < 2
                                  ? 'Enter city or service location'
                                  : null,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Description',
                          controller: _descriptionCtrl,
                          maxLines: 3,
                          hintText: 'Describe your mission and communities served',
                          validator: (v) =>
                              v == null || v.trim().length < 10
                                  ? 'Please enter at least 10 characters'
                                  : null,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Delivery Address (Optional)',
                          controller: _addressCtrl,
                          maxLines: 2,
                          hintText: 'Center address where pickers deliver items',
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Contact Person (Optional)',
                          controller: _contactPersonCtrl,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Contact Email (Optional)',
                          controller: _contactEmailCtrl,
                          keyboardType: TextInputType.emailAddress,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        CustomTextField(
                          label: 'Contact Phone (Optional)',
                          controller: _contactPhoneCtrl,
                          keyboardType: TextInputType.phone,
                        ),
                        const SizedBox(height: AppDimensions.lg),
                        const Text(
                          'Accepted Donation Categories',
                          style: AppTextStyles.labelLarge,
                        ),
                        const SizedBox(height: AppDimensions.sm),
                        Wrap(
                          spacing: AppDimensions.sm,
                          runSpacing: AppDimensions.xs,
                          children: categoryNames.map((name) {
                            final selected = _selectedCategories.contains(name);
                            return FilterChip(
                              label: Text(name),
                              selected: selected,
                              onSelected: (isSelected) {
                                setState(() {
                                  if (isSelected) {
                                    _selectedCategories.add(name);
                                  } else {
                                    _selectedCategories.remove(name);
                                  }
                                });
                              },
                            );
                          }).toList(),
                        ),
                        const SizedBox(height: AppDimensions.xl),
                        PrimaryButton(
                          label: profile == null
                              ? 'Submit Registration'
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
                          const Text(
                            'Upload a photo or scan of your NGO registration certificate or tax exemption record.',
                            style: AppTextStyles.bodySmall,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          DropdownButtonFormField<String>(
                            initialValue: _selectedDocType,
                            isExpanded: true,
                            decoration: const InputDecoration(
                              labelText: 'Document Type',
                            ),
                            items: const [
                              DropdownMenuItem(
                                value: 'REGISTRATION_CERTIFICATE',
                                child: Text('Registration Certificate'),
                              ),
                              DropdownMenuItem(
                                value: 'TAX_EXEMPTION',
                                child: Text('Tax Exemption Document'),
                              ),
                              DropdownMenuItem(
                                value: 'IDENTITY_PROOF',
                                child: Text('Authorized Representative ID'),
                              ),
                            ],
                            onChanged: (val) {
                              if (val != null) {
                                setState(() => _selectedDocType = val);
                              }
                            },
                          ),
                          const SizedBox(height: AppDimensions.md),
                          PrimaryButton(
                            label: 'Select & Upload Document Image',
                            icon: Icons.upload_file_rounded,
                            isLoading: _isUploadingDoc,
                            onPressed: _pickAndUploadDocument,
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
