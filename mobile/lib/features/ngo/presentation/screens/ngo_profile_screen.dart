import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/authenticated_image.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../donation/presentation/providers/donation_flow_provider.dart';
import '../../../explore/domain/entities/explore_entities.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

/// Enterprise sectioned NGO profile, organization details, address/contact,
/// logo upload, and verification document management screen.
class NgoProfileScreen extends ConsumerStatefulWidget {
  const NgoProfileScreen({super.key});

  @override
  ConsumerState<NgoProfileScreen> createState() => _NgoProfileScreenState();
}

class _NgoProfileScreenState extends ConsumerState<NgoProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  final _orgNameCtrl = TextEditingController();
  final _orgTypeCtrl = TextEditingController();
  final _descriptionCtrl = TextEditingController();
  final _websiteCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _stateCtrl = TextEditingController();
  final _pincodeCtrl = TextEditingController();
  final _contactPersonCtrl = TextEditingController();
  final _contactEmailCtrl = TextEditingController();
  final _contactPhoneCtrl = TextEditingController();

  final Set<String> _selectedCategories = {};
  DateTime? _establishedDate;
  String _selectedDocType = 'REGISTRATION_CERTIFICATE';
  bool _initialized = false;
  bool _isSaving = false;
  bool _isUploadingLogo = false;
  bool _isUploadingDoc = false;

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
    _orgTypeCtrl.dispose();
    _descriptionCtrl.dispose();
    _websiteCtrl.dispose();
    _locationCtrl.dispose();
    _addressCtrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _pincodeCtrl.dispose();
    _contactPersonCtrl.dispose();
    _contactEmailCtrl.dispose();
    _contactPhoneCtrl.dispose();
    super.dispose();
  }

  void _populate(MyNgoProfileEntity profile) {
    if (_initialized) return;
    _initialized = true;
    _orgNameCtrl.text = profile.organizationName;
    _orgTypeCtrl.text = profile.organizationType ?? '';
    _descriptionCtrl.text = profile.description;
    _websiteCtrl.text = profile.website ?? '';
    _locationCtrl.text = profile.location;
    _addressCtrl.text = profile.address ?? '';
    _cityCtrl.text = profile.city ?? '';
    _stateCtrl.text = profile.state ?? '';
    _pincodeCtrl.text = profile.pincode ?? '';
    _contactPersonCtrl.text = profile.contactPerson ?? '';
    _contactEmailCtrl.text = profile.contactEmail ?? '';
    _contactPhoneCtrl.text = profile.contactPhone ?? '';
    _establishedDate = profile.establishedDate;
    _selectedCategories
      ..clear()
      ..addAll(profile.acceptedCategories);
  }

  Future<void> _pickEstablishedDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _establishedDate ?? DateTime(now.year - 5),
      firstDate: DateTime(1900),
      lastDate: now,
    );
    if (picked != null && mounted) {
      setState(() => _establishedDate = picked);
    }
  }

  Future<void> _saveProfile() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (_selectedCategories.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Select at least one accepted donation category.'),
        ),
      );
      return;
    }

    setState(() => _isSaving = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).updateMyNgo(
            organizationName: _orgNameCtrl.text,
            organizationType: _orgTypeCtrl.text,
            establishedDate: _establishedDate,
            description: _descriptionCtrl.text,
            website: _websiteCtrl.text,
            location: _locationCtrl.text,
            addressText: _addressCtrl.text,
            city: _cityCtrl.text,
            state: _stateCtrl.text,
            pincode: _pincodeCtrl.text,
            contactPerson: _contactPersonCtrl.text,
            contactEmail: _contactEmailCtrl.text,
            contactPhone: _contactPhoneCtrl.text,
            acceptedCategories: _selectedCategories.toList(),
          );
      ref.invalidate(myNgoProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('NGO profile updated successfully.')),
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

  Future<void> _uploadLogo() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1200,
    );
    if (picked == null || !mounted) return;

    final bytes = await picked.readAsBytes();
    setState(() => _isUploadingLogo = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).uploadLogo(
            filePath: picked.path,
            bytes: bytes,
            filename: picked.name,
          );
      ref.invalidate(myNgoProfileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Organization logo updated.')),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isUploadingLogo = false);
    }
  }

  Future<void> _uploadDocument() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
    );
    if (picked == null || !mounted) return;

    final bytes = await picked.readAsBytes();
    setState(() => _isUploadingDoc = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).uploadDocument(
            documentType: _selectedDocType,
            filePath: picked.path,
            bytes: bytes,
            filename: picked.name,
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
    final categoryNames = categoriesAsync.maybeWhen(
      data: (List<CategoryEntity> list) => list.isEmpty
          ? _fallbackCategories
          : list.map((CategoryEntity c) => c.name).toList(),
      orElse: () => _fallbackCategories,
    );

    if (profileAsync.isLoading && !profileAsync.hasValue) {
      return const PortalDashboardSkeleton();
    }

    if (profileAsync.hasError && !profileAsync.hasValue) {
      return ErrorStateWidget(
        message: profileAsync.error.toString(),
        onRetry: () => ref.invalidate(myNgoProfileProvider),
      );
    }

    final profile = profileAsync.valueOrNull;
    if (profile == null) {
      return Padding(
        padding: const EdgeInsets.all(AppDimensions.screenPadding),
        child: EmptyStateWidget(
          icon: Icons.apartment_rounded,
          title: 'No NGO Profile Registered',
          subtitle:
              'Register your organization details to unlock verification and incoming donations.',
          actionLabel: 'Complete NGO Registration',
          onAction: () => context.push(AppRoutes.ngoRegister),
        ),
      );
    }

    _populate(profile);

    return Column(
      children: [
        if (profileAsync.isLoading) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: SingleChildScrollView(
            padding: AppBreakpoints.pagePadding(context),
            child: ResponsivePageContainer(
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Section 1: Organization Header + Logo + Verification Status
                    AppCard(
                      child: Row(
                        children: [
                          if (profile.imageUrl != null &&
                              profile.imageUrl!.isNotEmpty)
                            AuthenticatedImage(
                              url: profile.imageUrl!,
                              width: 72,
                              height: 72,
                              borderRadius: BorderRadius.circular(14),
                            )
                          else
                            Container(
                              width: 72,
                              height: 72,
                              decoration: BoxDecoration(
                                color: AppColors.primaryLight,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              alignment: Alignment.center,
                              child: Text(
                                profile.organizationName.isNotEmpty
                                    ? profile.organizationName[0].toUpperCase()
                                    : 'N',
                                style: AppTextStyles.displayLarge
                                    .copyWith(color: AppColors.primary),
                              ),
                            ),
                          const SizedBox(width: AppDimensions.md),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  profile.organizationName,
                                  style: AppTextStyles.titleLarge,
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'Verification: ${profile.verificationStatus.label}'
                                  '${profile.registrationNumber != null ? ' • Reg #${profile.registrationNumber}' : ''}',
                                  style: AppTextStyles.bodyMedium,
                                ),
                              ],
                            ),
                          ),
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(0, 42),
                            ),
                            onPressed: _isUploadingLogo ? null : _uploadLogo,
                            icon: _isUploadingLogo
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                : const Icon(Icons.photo_camera_outlined,
                                    size: 18),
                            label: Text(
                              _isUploadingLogo ? 'Uploading...' : 'Upload Logo',
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppDimensions.lg),

                    // Section 2: Organization Details
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Organization Information',
                            style: AppTextStyles.titleMedium,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _orgNameCtrl,
                            label: 'Organization Name',
                            validator: (v) => (v == null || v.trim().length < 3)
                                ? 'Enter organization name'
                                : null,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          Row(
                            children: [
                              Expanded(
                                child: CustomTextField(
                                  controller: _orgTypeCtrl,
                                  label: 'Organization Type (Trust, Society, Sec 8)',
                                  hintText: 'e.g. Charitable Trust',
                                ),
                              ),
                              const SizedBox(width: AppDimensions.md),
                              Expanded(
                                child: InkWell(
                                  onTap: _pickEstablishedDate,
                                  child: InputDecorator(
                                    decoration: const InputDecoration(
                                      labelText: 'Established Date',
                                      prefixIcon: Icon(
                                        Icons.calendar_today_outlined,
                                      ),
                                    ),
                                    child: Text(
                                      _establishedDate == null
                                          ? 'Select date (optional)'
                                          : DateFormat('dd MMM yyyy')
                                              .format(_establishedDate!),
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _descriptionCtrl,
                            label: 'About Your NGO & Mission',
                            maxLines: 3,
                            validator: (v) =>
                                (v == null || v.trim().length < 10)
                                    ? 'Enter mission description'
                                    : null,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _websiteCtrl,
                            label: 'Website (Optional)',
                            hintText: 'https://yourngo.org',
                          ),
                          const SizedBox(height: AppDimensions.md),
                          const Text(
                            'Accepted Donation Categories',
                            style: AppTextStyles.labelLarge,
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          Wrap(
                            spacing: AppDimensions.sm,
                            runSpacing: AppDimensions.xs,
                            children: categoryNames.map((cat) {
                              final selected = _selectedCategories.contains(cat);
                              return FilterChip(
                                label: Text(cat),
                                selected: selected,
                                onSelected: (val) {
                                  setState(() {
                                    if (val) {
                                      _selectedCategories.add(cat);
                                    } else {
                                      _selectedCategories.remove(cat);
                                    }
                                  });
                                },
                              );
                            }).toList(),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppDimensions.lg),

                    // Section 3: Address & Contact Information
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Address & Contact Details',
                            style: AppTextStyles.titleMedium,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _locationCtrl,
                            label: 'Operating Location Summary',
                            hintText: 'e.g. Jaipur, Rajasthan',
                            validator: (v) =>
                                (v == null || v.trim().isEmpty)
                                    ? 'Location is required'
                                    : null,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _addressCtrl,
                            label: 'Full Street Address',
                            maxLines: 2,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          Row(
                            children: [
                              Expanded(
                                child: CustomTextField(
                                  controller: _cityCtrl,
                                  label: 'City',
                                ),
                              ),
                              const SizedBox(width: AppDimensions.md),
                              Expanded(
                                child: CustomTextField(
                                  controller: _stateCtrl,
                                  label: 'State',
                                ),
                              ),
                              const SizedBox(width: AppDimensions.md),
                              Expanded(
                                child: CustomTextField(
                                  controller: _pincodeCtrl,
                                  label: 'Pincode',
                                  keyboardType: TextInputType.number,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.md),
                          Row(
                            children: [
                              Expanded(
                                child: CustomTextField(
                                  controller: _contactPersonCtrl,
                                  label: 'Contact Coordinator',
                                ),
                              ),
                              const SizedBox(width: AppDimensions.md),
                              Expanded(
                                child: CustomTextField(
                                  controller: _contactPhoneCtrl,
                                  label: 'Contact Phone',
                                  keyboardType: TextInputType.phone,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _contactEmailCtrl,
                            label: 'Official Contact Email',
                            keyboardType: TextInputType.emailAddress,
                          ),
                          const SizedBox(height: AppDimensions.lg),
                          PrimaryButton(
                            label: 'Save Organization Profile',
                            isLoading: _isSaving,
                            onPressed: _saveProfile,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppDimensions.lg),

                    // Section 4: Verification Documents
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Verification & Registration Documents',
                            style: AppTextStyles.titleMedium,
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          const Text(
                            'Upload Trust Deed, 12A/80G Certificate, or Address Proof. Documents remain private to your NGO and ARPIVA admins.',
                            style: AppTextStyles.bodyMedium,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          Row(
                            children: [
                              Expanded(
                                child: DropdownButtonFormField<String>(
                                  initialValue: _selectedDocType,
                                  decoration: const InputDecoration(
                                    labelText: 'Document Type',
                                  ),
                                  items: const [
                                    DropdownMenuItem(
                                      value: 'REGISTRATION_CERTIFICATE',
                                      child: Text('Registration Certificate'),
                                    ),
                                    DropdownMenuItem(
                                      value: 'TAX_EXEMPTION_80G',
                                      child: Text('80G / 12A Certificate'),
                                    ),
                                    DropdownMenuItem(
                                      value: 'ADDRESS_PROOF',
                                      child: Text('Office Address Proof'),
                                    ),
                                    DropdownMenuItem(
                                      value: 'PAN_CARD',
                                      child: Text('Organization PAN'),
                                    ),
                                  ],
                                  onChanged: (v) {
                                    if (v != null) {
                                      setState(() => _selectedDocType = v);
                                    }
                                  },
                                ),
                              ),
                              const SizedBox(width: AppDimensions.md),
                              FilledButton.icon(
                                style: FilledButton.styleFrom(
                                  minimumSize: const Size(0, 48),
                                ),
                                onPressed:
                                    _isUploadingDoc ? null : _uploadDocument,
                                icon: _isUploadingDoc
                                    ? const SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : const Icon(Icons.upload_file_rounded,
                                        size: 18),
                                label: Text(
                                  _isUploadingDoc
                                      ? 'Uploading...'
                                      : 'Upload Document',
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.md),
                          if (profile.documents.isEmpty)
                            const Text(
                              'No documents uploaded yet.',
                              style: AppTextStyles.bodyMedium,
                            )
                          else
                            ...profile.documents.map(
                              (doc) => Padding(
                                padding:
                                    const EdgeInsets.only(bottom: AppDimensions.sm),
                                child: ListTile(
                                  contentPadding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 4,
                                  ),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                    side: const BorderSide(
                                        color: AppColors.border),
                                  ),
                                  leading: const Icon(
                                    Icons.description_outlined,
                                    color: AppColors.primary,
                                  ),
                                  title: Text(doc.documentType),
                                  subtitle: Text(doc.originalFilename),
                                  trailing: Text(
                                    doc.verificationStatus.label,
                                    style: AppTextStyles.labelSmall.copyWith(
                                      color: doc.verificationStatus ==
                                              NgoVerificationStatus.verified
                                          ? AppColors.success
                                          : AppColors.warning,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
