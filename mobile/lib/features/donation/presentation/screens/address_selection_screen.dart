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
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/secondary_button.dart';
import '../../../authentication/presentation/widgets/auth_mode_switcher.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class AddressSelectionScreen extends ConsumerStatefulWidget {
  const AddressSelectionScreen({super.key});

  @override
  ConsumerState<AddressSelectionScreen> createState() =>
      _AddressSelectionScreenState();
}

class _AddressSelectionScreenState
    extends ConsumerState<AddressSelectionScreen> {
  final _formKey = GlobalKey<FormState>();
  final _addressLineController = TextEditingController();
  final _landmarkController = TextEditingController();
  final _cityController = TextEditingController();
  final _stateController = TextEditingController();
  final _pincodeController = TextEditingController();
  final _contactController = TextEditingController();

  bool _showAddForm = false;

  static final _pincodeRegex = RegExp(r'^[0-9]{4,10}$');
  static final _phoneRegex = RegExp(r'^\+?[0-9]{10,15}$');

  @override
  void dispose() {
    _addressLineController.dispose();
    _landmarkController.dispose();
    _cityController.dispose();
    _stateController.dispose();
    _pincodeController.dispose();
    _contactController.dispose();
    super.dispose();
  }

  Future<void> _saveAddress() async {
    ref.read(donationFlowProvider.notifier).clearError();
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    final created = await ref.read(donationFlowProvider.notifier).addNewAddress(
          addressLine: _addressLineController.text,
          landmark: _landmarkController.text,
          city: _cityController.text,
          stateName: _stateController.text,
          pincode: _pincodeController.text,
          contactNumber: _contactController.text,
        );

    if (created != null && mounted) {
      setState(() => _showAddForm = false);
      _addressLineController.clear();
      _landmarkController.clear();
      _cityController.clear();
      _stateController.clear();
      _pincodeController.clear();
      _contactController.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final addressesAsync = ref.watch(savedAddressesProvider);
    final draft = ref.watch(donationFlowProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Pickup Address')),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: AppDimensions.maxWizardWidth),
            child: Column(
              children: [
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: [
                      const DonationStepHeader(
                        currentStep: 4,
                        totalSteps: 8,
                        title: 'Choose pickup address',
                        subtitle:
                            'Select a saved pickup address or add a new manual address.',
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      if (draft.errorMessage != null) ...[
                        AuthErrorBanner(message: draft.errorMessage!),
                        const SizedBox(height: AppDimensions.md),
                      ],
                      addressesAsync.when(
                        loading: () =>
                            const LoadingWidget(message: 'Loading saved addresses...'),
                        error: (error, _) => ErrorStateWidget(
                          message: error is Failure ? error.message : error.toString(),
                          onRetry: () => ref.invalidate(savedAddressesProvider),
                        ),
                        data: (addresses) {
                          if (addresses.isEmpty && !_showAddForm) {
                            return EmptyStateWidget(
                              icon: Icons.location_on_outlined,
                              title: 'No Saved Addresses',
                              subtitle: 'Add a pickup address to continue your donation.',
                              actionLabel: 'Add New Address',
                              onAction: () => setState(() => _showAddForm = true),
                            );
                          }

                          return Column(
                            children: [
                              for (final addr in addresses) ...[
                                AppCard(
                                  onTap: () => ref
                                      .read(donationFlowProvider.notifier)
                                      .selectAddress(addr),
                                  borderColor:
                                      draft.selectedAddress?.id == addr.id
                                          ? AppColors.primary
                                          : AppColors.border,
                                  backgroundColor:
                                      draft.selectedAddress?.id == addr.id
                                          ? AppColors.primaryLight
                                              .withValues(alpha: 0.4)
                                          : AppColors.surface,
                                  child: Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      const Icon(
                                        Icons.location_on_outlined,
                                        color: AppColors.primary,
                                      ),
                                      const SizedBox(width: AppDimensions.md),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              addr.formattedSummary,
                                              style: AppTextStyles.bodyLarge,
                                            ),
                                            if (addr.contactNumber != null)
                                              Text(
                                                'Contact: ${addr.contactNumber}',
                                                style: AppTextStyles.bodySmall,
                                              ),
                                          ],
                                        ),
                                      ),
                                      if (draft.selectedAddress?.id == addr.id)
                                        const Icon(
                                          Icons.check_circle_rounded,
                                          color: AppColors.primary,
                                        ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: AppDimensions.md),
                              ],
                              SecondaryButton(
                                label: _showAddForm
                                    ? 'Hide Address Form'
                                    : 'Add New Address',
                                icon: _showAddForm
                                    ? Icons.expand_less_rounded
                                    : Icons.add_location_alt_outlined,
                                onPressed: () =>
                                    setState(() => _showAddForm = !_showAddForm),
                              ),
                            ],
                          );
                        },
                      ),
                      if (_showAddForm) ...[
                        const SizedBox(height: AppDimensions.lg),
                        AppCard(
                          child: Form(
                            key: _formKey,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const Text('New Pickup Address',
                                    style: AppTextStyles.titleMedium),
                                const SizedBox(height: AppDimensions.md),
                                CustomTextField(
                                  label: 'Full Address',
                                  hintText: 'House no, street, locality',
                                  controller: _addressLineController,
                                  validator: (value) {
                                    if (value == null || value.trim().length < 5) {
                                      return 'Enter a complete pickup address.';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: AppDimensions.md),
                                CustomTextField(
                                  label: 'Landmark (Optional)',
                                  controller: _landmarkController,
                                ),
                                const SizedBox(height: AppDimensions.md),
                                CustomTextField(
                                  label: 'City / Village',
                                  controller: _cityController,
                                  validator: (value) {
                                    if (value == null || value.trim().length < 2) {
                                      return 'City or village is required.';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: AppDimensions.md),
                                CustomTextField(
                                  label: 'State',
                                  controller: _stateController,
                                  validator: (value) {
                                    if (value == null || value.trim().length < 2) {
                                      return 'State is required.';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: AppDimensions.md),
                                CustomTextField(
                                  label: 'Pincode',
                                  controller: _pincodeController,
                                  keyboardType: TextInputType.number,
                                  validator: (value) {
                                    if (value == null ||
                                        !_pincodeRegex.hasMatch(value.trim())) {
                                      return 'Enter a valid 4 to 10 digit pincode.';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: AppDimensions.md),
                                CustomTextField(
                                  label: 'Contact Number',
                                  controller: _contactController,
                                  keyboardType: TextInputType.phone,
                                  validator: (value) {
                                    final trimmed = value?.trim() ?? '';
                                    if (trimmed.isNotEmpty &&
                                        !_phoneRegex.hasMatch(trimmed)) {
                                      return 'Enter a 10 to 15 digit contact number.';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: AppDimensions.lg),
                                PrimaryButton(
                                  label: 'Save Address',
                                  isLoading: draft.isSubmitting,
                                  onPressed: _saveAddress,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  child: PrimaryButton(
                    label: 'Continue to NGO Selection',
                    onPressed: draft.selectedAddress == null
                        ? null
                        : () => context.push(AppRoutes.ngoSelection),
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
