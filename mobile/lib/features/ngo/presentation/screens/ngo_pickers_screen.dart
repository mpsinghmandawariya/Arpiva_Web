import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/password_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../domain/entities/ngo_management_entities.dart';
import '../providers/ngo_management_provider.dart';

/// Enterprise NGO Pickers console allowing verified NGOs to onboard new pickers
/// and view verified active pickers ready for donation collection.
class NgoPickersScreen extends ConsumerStatefulWidget {
  const NgoPickersScreen({super.key});

  @override
  ConsumerState<NgoPickersScreen> createState() => _NgoPickersScreenState();
}

class _NgoPickersScreenState extends ConsumerState<NgoPickersScreen> {
  Future<void> _openAddPickerDialog() async {
    final created = await showDialog<NgoPickerEntity>(
      context: context,
      builder: (_) => const _AddNgoPickerDialog(),
    );
    if (created != null && mounted) {
      ref.invalidate(ngoPickersProvider);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Picker "${created.fullName}" added and verified for pickups.',
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(myNgoProfileProvider);
    final pickersAsync = ref.watch(ngoPickersProvider);
    final isVerifiedNgo = profileAsync.valueOrNull?.isVerified ?? false;

    return Column(
      children: [
        if (pickersAsync.isLoading && pickersAsync.hasValue)
          const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(ngoPickersProvider);
              await ref.read(ngoPickersProvider.future);
            },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: AppBreakpoints.pagePadding(context),
              child: ResponsivePageContainer(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (!isVerifiedNgo) ...[
                      AppCard(
                        backgroundColor: AppColors.warningLight,
                        borderColor: AppColors.warning.withValues(alpha: 0.4),
                        child: const Row(
                          children: [
                            Icon(Icons.hourglass_top_rounded,
                                color: AppColors.warning),
                            SizedBox(width: AppDimensions.sm),
                            Expanded(
                              child: Text(
                                'Your NGO must be verified by an ARPIVA admin before you can add or assign pickers.',
                                style: AppTextStyles.bodyMedium,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppDimensions.lg),
                    ] else ...[
                      AppCard(
                        child: LayoutBuilder(
                          builder: (context, constraints) {
                            final wide = constraints.maxWidth >= 640;
                            const info = Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Manage Collection Pickers',
                                  style: AppTextStyles.headlineMedium,
                                ),
                                SizedBox(height: AppDimensions.xs),
                                Text(
                                  'Add field pickers for your organization or view verified available pickers to assign accepted donations.',
                                  style: AppTextStyles.bodyMedium,
                                ),
                              ],
                            );
                            final button = PrimaryButton(
                              label: 'Add New Picker',
                              icon: Icons.person_add_alt_1_rounded,
                              onPressed: _openAddPickerDialog,
                            );
                            if (!wide) {
                              return Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  info,
                                  const SizedBox(height: AppDimensions.md),
                                  button,
                                ],
                              );
                            }
                            return Row(
                              children: [
                                const Expanded(child: info),
                                const SizedBox(width: AppDimensions.lg),
                                SizedBox(width: 220, child: button),
                              ],
                            );
                          },
                        ),
                      ),
                      const SizedBox(height: AppDimensions.lg),
                    ],
                    if (pickersAsync.isLoading && !pickersAsync.hasValue)
                      const PortalCardListSkeleton(count: 3)
                    else if (pickersAsync.hasError && !pickersAsync.hasValue)
                      ErrorStateWidget(
                        message: pickersAsync.error is Failure
                            ? (pickersAsync.error as Failure).message
                            : pickersAsync.error.toString(),
                        onRetry: () => ref.invalidate(ngoPickersProvider),
                      )
                    else if ((pickersAsync.valueOrNull ?? const []).isEmpty)
                      EmptyStateWidget(
                        icon: Icons.local_shipping_outlined,
                        title: 'No Verified Pickers Yet',
                        subtitle: isVerifiedNgo
                            ? 'Add your first picker to start assigning pickups for accepted donations.'
                            : 'Verified pickers will appear here once approved.',
                        actionLabel: isVerifiedNgo ? 'Add First Picker' : null,
                        onAction: isVerifiedNgo ? _openAddPickerDialog : null,
                      )
                    else
                      ResponsiveGrid(
                        tabletColumns: 2,
                        desktopColumns: 3,
                        children: [
                          for (final picker in (pickersAsync.valueOrNull ??
                              const <NgoPickerEntity>[]))
                            _PickerCard(picker: picker),
                        ],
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

class _PickerCard extends StatelessWidget {
  const _PickerCard({required this.picker});

  final NgoPickerEntity picker;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: AppColors.primaryLight,
                child: const Icon(
                  Icons.person_outline_rounded,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(width: AppDimensions.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      picker.fullName,
                      style: AppTextStyles.titleMedium,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      '${picker.city} (${picker.pincode})',
                      style: AppTextStyles.bodySmall,
                    ),
                  ],
                ),
              ),
              if (picker.isVerified)
                const Chip(
                  avatar: Icon(
                    Icons.verified_rounded,
                    size: 16,
                    color: AppColors.success,
                  ),
                  label: Text('Verified'),
                  backgroundColor: AppColors.successLight,
                  visualDensity: VisualDensity.compact,
                ),
            ],
          ),
          const Divider(height: AppDimensions.lg),
          Text('Mobile: ${picker.mobile}', style: AppTextStyles.bodyMedium),
          if (picker.email != null && picker.email!.isNotEmpty)
            Text('Email: ${picker.email}', style: AppTextStyles.bodySmall),
          if (picker.addressLine != null && picker.addressLine!.isNotEmpty)
            Text(
              'Address: ${picker.addressLine}',
              style: AppTextStyles.bodySmall,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          const SizedBox(height: AppDimensions.sm),
          Wrap(
            spacing: AppDimensions.xs,
            children: [
              Chip(
                label: Text(
                  picker.isAvailable ? 'Available' : 'Unavailable',
                  style: AppTextStyles.labelSmall.copyWith(
                    color: picker.isAvailable
                        ? AppColors.success
                        : AppColors.textSecondary,
                  ),
                ),
                backgroundColor: picker.isAvailable
                    ? AppColors.successLight
                    : AppColors.surfaceVariant,
                visualDensity: VisualDensity.compact,
              ),
              Chip(
                label: Text(
                  'Active jobs: ${picker.activeAssignmentsCount}',
                  style: AppTextStyles.labelSmall,
                ),
                backgroundColor: AppColors.surfaceVariant,
                visualDensity: VisualDensity.compact,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _AddNgoPickerDialog extends ConsumerStatefulWidget {
  const _AddNgoPickerDialog();

  @override
  ConsumerState<_AddNgoPickerDialog> createState() =>
      _AddNgoPickerDialogState();
}

class _AddNgoPickerDialogState extends ConsumerState<_AddNgoPickerDialog> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _mobileCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _pincodeCtrl = TextEditingController();
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _mobileCtrl.dispose();
    _passwordCtrl.dispose();
    _addressCtrl.dispose();
    _cityCtrl.dispose();
    _pincodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final created = await ref.read(ngoManagementRepositoryProvider).addPicker(
            fullName: _nameCtrl.text.trim(),
            email: _emailCtrl.text.trim(),
            mobile: _mobileCtrl.text.trim(),
            password: _passwordCtrl.text,
            addressLine: _addressCtrl.text.trim(),
            city: _cityCtrl.text.trim(),
            pincode: _pincodeCtrl.text.trim(),
          );
      if (!mounted) return;
      Navigator.of(context).pop(created);
    } on Failure catch (failure) {
      if (!mounted) return;
      setState(() => _error = failure.message);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Add Verified Picker'),
      content: SizedBox(
        width: 480,
        child: SingleChildScrollView(
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Create a verified picker account so they can sign in and collect donations for your NGO.',
                  style: AppTextStyles.bodySmall,
                ),
                const SizedBox(height: AppDimensions.md),
                if (_error != null) ...[
                  Container(
                    padding: const EdgeInsets.all(AppDimensions.sm),
                    decoration: BoxDecoration(
                      color: AppColors.errorLight,
                      borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                    ),
                    child: Text(
                      _error!,
                      style: AppTextStyles.bodySmall.copyWith(
                        color: AppColors.error,
                      ),
                    ),
                  ),
                  const SizedBox(height: AppDimensions.md),
                ],
                CustomTextField(
                  label: 'Full Name',
                  controller: _nameCtrl,
                  hintText: 'e.g., Arjun Rathore',
                  validator: (v) =>
                      v == null || v.trim().length < 2 ? 'Enter full name' : null,
                ),
                const SizedBox(height: AppDimensions.sm),
                CustomTextField(
                  label: 'Email Address',
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  hintText: 'picker@ngo.org',
                  validator: (v) => v == null || !v.contains('@')
                      ? 'Enter a valid email'
                      : null,
                ),
                const SizedBox(height: AppDimensions.sm),
                CustomTextField(
                  label: 'Mobile Number',
                  controller: _mobileCtrl,
                  keyboardType: TextInputType.phone,
                  hintText: '10-digit mobile number',
                  validator: (v) => v == null || v.trim().length < 10
                      ? 'Enter a valid 10-15 digit number'
                      : null,
                ),
                const SizedBox(height: AppDimensions.sm),
                PasswordField(
                  label: 'Temporary Login Password',
                  controller: _passwordCtrl,
                  validator: (v) => v == null || v.length < 8
                      ? 'Minimum 8 characters required'
                      : null,
                ),
                const SizedBox(height: AppDimensions.sm),
                CustomTextField(
                  label: 'Address Line',
                  controller: _addressCtrl,
                  hintText: 'Street / Locality',
                  validator: (v) => v == null || v.trim().length < 5
                      ? 'Enter street address'
                      : null,
                ),
                const SizedBox(height: AppDimensions.sm),
                Row(
                  children: [
                    Expanded(
                      child: CustomTextField(
                        label: 'City',
                        controller: _cityCtrl,
                        validator: (v) => v == null || v.trim().length < 2
                            ? 'Enter city'
                            : null,
                      ),
                    ),
                    const SizedBox(width: AppDimensions.sm),
                    Expanded(
                      child: CustomTextField(
                        label: 'Pincode',
                        controller: _pincodeCtrl,
                        keyboardType: TextInputType.number,
                        validator: (v) => v == null || v.trim().length < 4
                            ? 'Enter pincode'
                            : null,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _submitting ? null : () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _submitting ? null : _submit,
          child: Text(_submitting ? 'Adding...' : 'Add Picker'),
        ),
      ],
    );
  }
}
