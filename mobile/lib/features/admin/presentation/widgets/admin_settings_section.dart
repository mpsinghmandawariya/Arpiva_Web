import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../domain/entities/admin_entities.dart';
import '../providers/admin_panel_provider.dart';

class AdminSettingsSection extends ConsumerStatefulWidget {
  const AdminSettingsSection({super.key});

  @override
  ConsumerState<AdminSettingsSection> createState() =>
      _AdminSettingsSectionState();
}

class _AdminSettingsSectionState extends ConsumerState<AdminSettingsSection> {
  final _formKey = GlobalKey<FormState>();
  final _maxUploadCtrl = TextEditingController();
  final _minMoneyCtrl = TextEditingController();
  final _maxMoneyCtrl = TextEditingController();
  bool _maintenanceMode = false;
  bool _initialized = false;
  bool _isSaving = false;

  @override
  void dispose() {
    _maxUploadCtrl.dispose();
    _minMoneyCtrl.dispose();
    _maxMoneyCtrl.dispose();
    super.dispose();
  }

  void _populate(AdminSystemSettingsEntity s) {
    if (_initialized) return;
    _initialized = true;
    _maxUploadCtrl.text = s.maxUploadSizeMb.toString();
    _minMoneyCtrl.text = s.minMoneyDonationInr.toString();
    _maxMoneyCtrl.text = s.maxMoneyDonationInr.toString();
    _maintenanceMode = s.maintenanceMode;
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _isSaving = true);
    try {
      await ref.read(adminPanelRemoteDataSourceProvider).updateSettings(
            maxUploadSizeMb: int.parse(_maxUploadCtrl.text.trim()),
            minMoneyDonationInr: int.parse(_minMoneyCtrl.text.trim()),
            maxMoneyDonationInr: int.parse(_maxMoneyCtrl.text.trim()),
            maintenanceMode: _maintenanceMode,
          );
      ref.invalidate(adminSettingsProvider);
      ref.invalidate(adminAuditLogsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(
          const SnackBar(content: Text('System settings saved.')),
        );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final settingsAsync = ref.watch(adminSettingsProvider);

    return settingsAsync.when(
      loading: () => const LoadingWidget(message: 'Loading system settings...'),
      error: (err, _) => ErrorStateWidget(
        message: err.toString(),
        onRetry: () => ref.invalidate(adminSettingsProvider),
      ),
      data: (settings) {
        _populate(settings);
        return SingleChildScrollView(
          padding: const EdgeInsets.all(AppDimensions.screenPadding),
          child: Form(
            key: _formKey,
            child: AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Operational Configuration',
                    style: AppTextStyles.titleLarge,
                  ),
                  const SizedBox(height: AppDimensions.xs),
                  Text(
                    'Permitted upload MIME types: ${settings.allowedUploadTypes.join(', ')}',
                    style: AppTextStyles.bodySmall,
                  ),
                  const SizedBox(height: AppDimensions.md),
                  CustomTextField(
                    label: 'Max Upload Size (MB)',
                    controller: _maxUploadCtrl,
                    keyboardType: TextInputType.number,
                    validator: (v) {
                      final parsed = int.tryParse(v?.trim() ?? '');
                      if (parsed == null || parsed < 1 || parsed > 25) {
                        return 'Enter between 1 and 25 MB';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: AppDimensions.md),
                  CustomTextField(
                    label: 'Minimum Money Donation (INR)',
                    controller: _minMoneyCtrl,
                    keyboardType: TextInputType.number,
                    validator: (v) {
                      final parsed = int.tryParse(v?.trim() ?? '');
                      if (parsed == null || parsed < 1) {
                        return 'Enter amount >= 1';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: AppDimensions.md),
                  CustomTextField(
                    label: 'Maximum Money Donation (INR)',
                    controller: _maxMoneyCtrl,
                    keyboardType: TextInputType.number,
                    validator: (v) {
                      final parsed = int.tryParse(v?.trim() ?? '');
                      if (parsed == null || parsed < 100) {
                        return 'Enter amount >= 100';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: AppDimensions.sm),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Maintenance Mode'),
                    subtitle: const Text(
                      'Temporarily restricts non-admin write operations when enabled.',
                    ),
                    value: _maintenanceMode,
                    onChanged: (v) => setState(() => _maintenanceMode = v),
                  ),
                  const SizedBox(height: AppDimensions.lg),
                  PrimaryButton(
                    label: 'Save Settings',
                    isLoading: _isSaving,
                    onPressed: _save,
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
