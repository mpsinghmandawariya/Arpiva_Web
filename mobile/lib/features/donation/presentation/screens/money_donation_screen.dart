import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/cancellable_provider.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/upi_qr_code.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../../ngo_discovery/domain/entities/ngo_entity.dart';
import '../../../ngo_discovery/presentation/providers/ngo_discovery_provider.dart';

class _MoneyQrIntent {
  const _MoneyQrIntent({
    required this.id,
    required this.referenceCode,
    required this.amountInr,
    required this.upiIdUsed,
    required this.upiMerchantName,
    required this.upiUri,
    required this.status,
    required this.ngoName,
    required this.createdAt,
    this.disclaimer,
  });

  final String id;
  final String referenceCode;
  final int amountInr;
  final String upiIdUsed;
  final String upiMerchantName;
  final String upiUri;
  final String status;
  final String ngoName;
  final DateTime createdAt;
  final String? disclaimer;

  factory _MoneyQrIntent.fromJson(Map<String, dynamic> json) {
    final ngo = json['ngo'] as Map<String, dynamic>?;
    return _MoneyQrIntent(
      id: (json['id'] ?? '').toString(),
      referenceCode: (json['referenceCode'] ?? '').toString(),
      amountInr: (json['amountInr'] as num?)?.toInt() ?? 0,
      upiIdUsed: (json['upiIdUsed'] ?? '').toString(),
      upiMerchantName: (json['upiMerchantName'] ?? '').toString(),
      upiUri: (json['upiUri'] ?? '').toString(),
      status: (json['status'] ?? 'QR_GENERATED').toString(),
      ngoName: (ngo?['organizationName'] ?? 'Verified NGO').toString(),
      createdAt:
          DateTime.tryParse((json['createdAt'] as String?) ?? '') ?? DateTime.now(),
      disclaimer: json['disclaimer'] as String?,
    );
  }
}

final _donorMoneyQrHistoryProvider =
    FutureProvider.autoDispose<List<_MoneyQrIntent>>((ref) {
  ref.watch(authProvider.select((s) => s.user?.id));
  final dio = ref.watch(dioClientProvider);
  return runCachedCancellable(ref, () async {
    final res = await dio.get<dynamic>(ApiEndpoints.myDonationMoneyQr);
    final list = res.data is List ? res.data as List<dynamic> : const <dynamic>[];
    return list
        .whereType<Map<String, dynamic>>()
        .map(_MoneyQrIntent.fromJson)
        .toList();
  });
});

/// Simplified UPI QR Money Donation screen for Donors.
/// Displays administrator-configured NGO UPI ID and prefilled QR code without
/// automated payment gateway checkout or fake verification claims.
class MoneyDonationScreen extends ConsumerStatefulWidget {
  const MoneyDonationScreen({super.key});

  @override
  ConsumerState<MoneyDonationScreen> createState() =>
      _MoneyDonationScreenState();
}

class _MoneyDonationScreenState extends ConsumerState<MoneyDonationScreen> {
  final _formKey = GlobalKey<FormState>();
  final _amountCtrl = TextEditingController(text: '500');
  final _noteCtrl = TextEditingController();

  NgoEntity? _selectedNgo;
  _MoneyQrIntent? _activeQr;
  bool _isGenerating = false;

  static const _quickAmounts = [1, 10, 50, 100, 500, 1000];

  @override
  void dispose() {
    _amountCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _generateQr() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final ngo = _selectedNgo;
    if (ngo == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select a verified NGO.')),
      );
      return;
    }
    if (ngo.upiId == null || ngo.upiId!.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'This NGO has no administrator-configured UPI ID yet. Choose another NGO or ask Admin to configure UPI.',
          ),
        ),
      );
      return;
    }

    final amount = int.parse(_amountCtrl.text.trim());
    setState(() => _isGenerating = true);
    try {
      final res = await ref.read(dioClientProvider).post<Map<String, dynamic>>(
        ApiEndpoints.donationMoneyQr,
        data: {
          'ngoId': ngo.id,
          'amountInr': amount,
          if (_noteCtrl.text.trim().isNotEmpty)
            'donorNote': _noteCtrl.text.trim(),
        },
      );
      final intent = _MoneyQrIntent.fromJson(res.data ?? const {});
      ref.invalidate(_donorMoneyQrHistoryProvider);
      if (!mounted) return;
      setState(() => _activeQr = intent);
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(failure.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _isGenerating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ngosAsync = ref.watch(ngoListProvider);
    final historyAsync = ref.watch(_donorMoneyQrHistoryProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Money Donation (UPI QR)')),
      body: ngosAsync.when(
        loading: () => const PortalCardListSkeleton(count: 2),
        error: (err, _) => ErrorStateWidget(
          message: err.toString(),
          onRetry: () => ref.invalidate(ngoListProvider),
        ),
        data: (discovery) {
          final verifiedNgos =
              discovery.ngos.where((n) => n.isVerified).toList();
          if (verifiedNgos.isEmpty) {
            return const Padding(
              padding: EdgeInsets.all(AppDimensions.screenPadding),
              child: EmptyStateWidget(
                icon: Icons.apartment_outlined,
                title: 'No Verified NGOs Available',
                subtitle:
                    'Once an NGO is verified and has an admin-configured UPI ID, you can donate via UPI QR here.',
              ),
            );
          }

          if (_selectedNgo == null ||
              !verifiedNgos.any((n) => n.id == _selectedNgo!.id)) {
            _selectedNgo = verifiedNgos.firstWhere(
              (n) => n.upiId != null && n.upiId!.isNotEmpty,
              orElse: () => verifiedNgos.first,
            );
          }

          final hasConfiguredUpi =
              _selectedNgo?.upiId != null && _selectedNgo!.upiId!.isNotEmpty;

          return SingleChildScrollView(
            padding: AppBreakpoints.pagePadding(context),
            child: ResponsivePageContainer(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.all(AppDimensions.md),
                    decoration: BoxDecoration(
                      color: AppColors.infoLight,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AppColors.info.withValues(alpha: 0.35),
                      ),
                    ),
                    child: const Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(Icons.info_outline_rounded, color: AppColors.info),
                        SizedBox(width: AppDimensions.sm),
                        Expanded(
                          child: Text(
                            'Direct UPI QR Flow: Scan the QR code with any UPI app (GPay, PhonePe, Paytm, BHIM). '
                            'Payment verification is not automated yet—ARPIVA does not automatically mark transfers as paid or issue payment receipts.',
                            style: AppTextStyles.bodySmall,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppDimensions.lg),
                  AppCard(
                    child: Form(
                      key: _formKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text(
                            '1. Select Verified NGO & Enter Amount',
                            style: AppTextStyles.titleMedium,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          DropdownButtonFormField<NgoEntity>(
                            initialValue: _selectedNgo,
                            isExpanded: true,
                            decoration: const InputDecoration(
                              labelText: 'Verified NGO',
                            ),
                            items: verifiedNgos.map((n) {
                              final ready =
                                  n.upiId != null && n.upiId!.isNotEmpty;
                              return DropdownMenuItem(
                                value: n,
                                child: Text(
                                  ready
                                      ? '${n.name} (${n.upiId})'
                                      : '${n.name} — UPI not configured',
                                  overflow: TextOverflow.ellipsis,
                                ),
                              );
                            }).toList(),
                            onChanged: (v) {
                              setState(() {
                                _selectedNgo = v;
                                _activeQr = null;
                              });
                            },
                          ),
                          if (!hasConfiguredUpi) ...[
                            const SizedBox(height: AppDimensions.sm),
                            Text(
                              'This NGO does not have an administrator-configured UPI ID yet. An Admin must configure it before generating a UPI QR.',
                              style: AppTextStyles.bodySmall
                                  .copyWith(color: AppColors.warning),
                            ),
                          ],
                          const SizedBox(height: AppDimensions.md),
                          Wrap(
                            spacing: AppDimensions.sm,
                            runSpacing: AppDimensions.xs,
                            children: _quickAmounts
                                .map(
                                  (amt) => ActionChip(
                                    label: Text('INR $amt'),
                                    onPressed: () {
                                      setState(() {
                                        _amountCtrl.text = '$amt';
                                      });
                                    },
                                  ),
                                )
                                .toList(),
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _amountCtrl,
                            label: 'Donation Amount (INR)',
                            hintText: 'e.g. 100',
                            keyboardType: TextInputType.number,
                            validator: (v) {
                              final val = int.tryParse(v?.trim() ?? '');
                              if (val == null || val < 1) {
                                return 'Enter at least INR 1';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: AppDimensions.md),
                          CustomTextField(
                            controller: _noteCtrl,
                            label: 'Note for NGO (Optional)',
                            hintText: 'e.g. For school notebooks',
                          ),
                          const SizedBox(height: AppDimensions.lg),
                          PrimaryButton(
                            label: 'Generate UPI QR Code',
                            icon: Icons.qr_code_2_rounded,
                            isLoading: _isGenerating,
                            onPressed:
                                hasConfiguredUpi ? _generateQr : null,
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (_activeQr != null) ...[
                    const SizedBox(height: AppDimensions.lg),
                    AppCard(
                      child: Column(
                        children: [
                          Text(
                            'Scan with Any UPI App',
                            style: AppTextStyles.titleLarge
                                .copyWith(color: AppColors.primary),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'INR ${_activeQr!.amountInr} • ${_activeQr!.upiMerchantName}',
                            style: AppTextStyles.headlineMedium,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          UpiQrCodeWidget(data: _activeQr!.upiUri, size: 220),
                          const SizedBox(height: AppDimensions.md),
                          SelectableText(
                            'UPI ID: ${_activeQr!.upiIdUsed}',
                            style: AppTextStyles.labelLarge,
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Reference: ${_activeQr!.referenceCode} • Status: ${_activeQr!.status} (Unverified)',
                            style: AppTextStyles.bodySmall,
                          ),
                          const SizedBox(height: AppDimensions.md),
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(0, 42),
                            ),
                            onPressed: () {
                              Clipboard.setData(
                                ClipboardData(text: _activeQr!.upiIdUsed),
                              );
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'Copied UPI ID: ${_activeQr!.upiIdUsed}',
                                  ),
                                ),
                              );
                            },
                            icon: const Icon(Icons.copy_rounded, size: 18),
                            label: const Text('Copy UPI ID'),
                          ),
                          const SizedBox(height: AppDimensions.md),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppColors.warningLight,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              _activeQr!.disclaimer ??
                                  'Scanning this QR code does not automatically prove payment completion.',
                              style: AppTextStyles.bodySmall,
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: AppDimensions.lg),
                  const Text(
                    'Generated UPI QR History (Unverified)',
                    style: AppTextStyles.titleMedium,
                  ),
                  const SizedBox(height: AppDimensions.sm),
                  historyAsync.when(
                    loading: () => const PortalCardListSkeleton(count: 2),
                    error: (_, __) => const SizedBox.shrink(),
                    data: (records) {
                      if (records.isEmpty) {
                        return const Text(
                          'No UPI QR codes generated yet.',
                          style: AppTextStyles.bodyMedium,
                        );
                      }
                      return Column(
                        children: records
                            .map(
                              (r) => Padding(
                                padding: const EdgeInsets.only(
                                    bottom: AppDimensions.sm),
                                child: AppCard(
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              '${r.ngoName} • INR ${r.amountInr}',
                                              style: AppTextStyles.titleMedium,
                                            ),
                                            Text(
                                              '${r.referenceCode} • ${r.upiIdUsed} • ${DateFormat.yMMMd().format(r.createdAt.toLocal())}',
                                              style: AppTextStyles.bodySmall,
                                            ),
                                          ],
                                        ),
                                      ),
                                      Chip(
                                        label: Text(r.status),
                                        backgroundColor: AppColors.warningLight,
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            )
                            .toList(),
                      );
                    },
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
