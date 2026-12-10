import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../donation/presentation/providers/donation_flow_provider.dart';
import '../../../explore/domain/entities/explore_entities.dart';
import '../providers/ngo_management_provider.dart';

/// Allows NGOs to publish needed item requirements and close fulfilled ones.
class NgoRequirementsScreen extends ConsumerStatefulWidget {
  const NgoRequirementsScreen({super.key});

  @override
  ConsumerState<NgoRequirementsScreen> createState() =>
      _NgoRequirementsScreenState();
}

class _NgoRequirementsScreenState extends ConsumerState<NgoRequirementsScreen> {
  bool _isMutating = false;

  Future<void> _showCreateRequirementDialog(
    List<CategoryEntity> categories,
  ) async {
    if (categories.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Categories are unavailable. Please refresh first.'),
        ),
      );
      return;
    }

    final result = await showDialog<_RequirementDraftResult>(
      context: context,
      builder: (_) => _CreateRequirementDialog(categories: categories),
    );

    if (result == null || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).createRequirement(
            title: result.title,
            description: result.description,
            categoryId: result.categoryId,
            itemName: result.itemName,
            requiredQuantity: result.requiredQuantity,
            unit: result.unit,
          );
      ref.invalidate(myNgoRequirementsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Requirement published.')),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  Future<void> _closeRequirement(String id, String title) async {
    final confirm = await ConfirmationDialog.show(
      context,
      title: 'Close Requirement?',
      message: 'Mark "$title" as closed so it no longer appears as an open need.',
      confirmLabel: 'Close',
      destructive: true,
    );
    if (!confirm || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(ngoManagementRepositoryProvider).closeRequirement(id);
      ref.invalidate(myNgoRequirementsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Requirement closed.')),
      );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(failure.message)),
      );
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final reqAsync = ref.watch(myNgoRequirementsProvider);
    final categoriesAsync = ref.watch(donationCategoriesProvider);
    final categories = categoriesAsync.valueOrNull ?? const <CategoryEntity>[];

    return ResponsivePageContainer(
      child: Column(
        children: [
          if (reqAsync.isLoading && reqAsync.hasValue)
            const LinearProgressIndicator(minHeight: 2),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPadding,
              AppDimensions.md,
              AppDimensions.screenPadding,
              AppDimensions.sm,
            ),
            child: PrimaryButton(
              label: 'Add Requirement',
              icon: Icons.add_rounded,
              isLoading: _isMutating,
              onPressed: () => _showCreateRequirementDialog(categories),
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(myNgoRequirementsProvider);
                await ref.read(myNgoRequirementsProvider.future);
              },
              child: (reqAsync.isLoading && !reqAsync.hasValue)
                  ? const PortalCardListSkeleton(count: 3)
                  : (reqAsync.hasError && !reqAsync.hasValue)
                      ? ErrorStateWidget(
                          message: reqAsync.error.toString(),
                          onRetry: () =>
                              ref.invalidate(myNgoRequirementsProvider),
                        )
                      : () {
                          final requirements = reqAsync.valueOrNull ?? const [];
                          if (requirements.isEmpty) {
                            return ListView(
                              padding: const EdgeInsets.all(
                                  AppDimensions.screenPadding),
                              children: [
                                EmptyStateWidget(
                                  icon: Icons.checklist_rounded,
                                  title: 'No requirements yet',
                                  subtitle:
                                      'Publish specific items and quantities your NGO currently needs.',
                                  actionLabel: 'Add Requirement',
                                  onAction: () =>
                                      _showCreateRequirementDialog(categories),
                                ),
                              ],
                            );
                          }

                          return ListView.separated(
                            padding:
                                const EdgeInsets.all(AppDimensions.screenPadding),
                            itemCount: requirements.length,
                            separatorBuilder: (_, __) =>
                                const SizedBox(height: AppDimensions.md),
                            itemBuilder: (context, index) {
                              final req = requirements[index];
                              final upperStatus = req.status.toUpperCase();
                              final isOpen = upperStatus == 'ACTIVE' ||
                                  upperStatus == 'OPEN';
                              return AppCard(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            req.title,
                                            style: AppTextStyles.titleMedium,
                                          ),
                                        ),
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: AppDimensions.sm,
                                            vertical: AppDimensions.xs,
                                          ),
                                          decoration: BoxDecoration(
                                            color: isOpen
                                                ? AppColors.successLight
                                                : AppColors.surfaceVariant,
                                            borderRadius: BorderRadius.circular(
                                              AppDimensions.radiusPill,
                                            ),
                                          ),
                                          child: Text(
                                            req.status,
                                            style: AppTextStyles.labelSmall
                                                .copyWith(
                                              color: isOpen
                                                  ? AppColors.success
                                                  : AppColors.textSecondary,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    if (req.description?.isNotEmpty == true) ...[
                                      const SizedBox(height: AppDimensions.xs),
                                      Text(req.description!,
                                          style: AppTextStyles.bodySmall),
                                    ],
                                    const SizedBox(height: AppDimensions.sm),
                                    ...req.items.map(
                                      (item) => Padding(
                                        padding:
                                            const EdgeInsets.only(bottom: 4),
                                        child: Text(
                                          '• ${item.itemName} (${item.categoryName}): ${item.receivedQuantity}/${item.requiredQuantity} ${item.unit}',
                                          style: AppTextStyles.bodyMedium,
                                        ),
                                      ),
                                    ),
                                    if (isOpen) ...[
                                      const SizedBox(height: AppDimensions.sm),
                                      Align(
                                        alignment: Alignment.centerRight,
                                        child: TextButton.icon(
                                          onPressed: _isMutating
                                              ? null
                                              : () => _closeRequirement(
                                                  req.id, req.title),
                                          icon: const Icon(
                                            Icons.check_circle_outline_rounded,
                                            size: 18,
                                          ),
                                          label: const Text('Close Requirement'),
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              );
                            },
                          );
                        }(),
            ),
          ),
        ],
      ),
    );
  }
}

class _RequirementDraftResult {
  const _RequirementDraftResult({
    required this.title,
    required this.description,
    required this.categoryId,
    required this.itemName,
    required this.requiredQuantity,
    required this.unit,
  });

  final String title;
  final String? description;
  final String categoryId;
  final String itemName;
  final int requiredQuantity;
  final String unit;
}

class _CreateRequirementDialog extends StatefulWidget {
  const _CreateRequirementDialog({required this.categories});

  final List<CategoryEntity> categories;

  @override
  State<_CreateRequirementDialog> createState() =>
      _CreateRequirementDialogState();
}

class _CreateRequirementDialogState extends State<_CreateRequirementDialog> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _itemNameCtrl = TextEditingController();
  final _qtyCtrl = TextEditingController(text: '10');
  late String _selectedCategoryId = widget.categories.first.id;
  String _selectedUnit = 'pieces';

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _itemNameCtrl.dispose();
    _qtyCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Publish NGO Requirement', style: AppTextStyles.titleLarge),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CustomTextField(
                label: 'Requirement Title',
                controller: _titleCtrl,
                hintText: 'e.g., Winter Blankets Drive',
                validator: (v) => v == null || v.trim().length < 3
                    ? 'Enter requirement title'
                    : null,
              ),
              const SizedBox(height: AppDimensions.md),
              DropdownButtonFormField<String>(
                initialValue: _selectedCategoryId,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Category'),
                items: widget.categories
                    .map(
                      (cat) => DropdownMenuItem(
                        value: cat.id,
                        child: Text(cat.name),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value != null) {
                    setState(() => _selectedCategoryId = value);
                  }
                },
              ),
              const SizedBox(height: AppDimensions.md),
              CustomTextField(
                label: 'Item Name',
                controller: _itemNameCtrl,
                hintText: 'e.g., Warm Blankets',
                validator: (v) =>
                    v == null || v.trim().length < 2 ? 'Enter item name' : null,
              ),
              const SizedBox(height: AppDimensions.md),
              Row(
                children: [
                  Expanded(
                    child: CustomTextField(
                      label: 'Quantity',
                      controller: _qtyCtrl,
                      keyboardType: TextInputType.number,
                      validator: (v) {
                        final parsed = int.tryParse(v?.trim() ?? '');
                        if (parsed == null || parsed <= 0) {
                          return 'Enter > 0';
                        }
                        return null;
                      },
                    ),
                  ),
                  const SizedBox(width: AppDimensions.sm),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _selectedUnit,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Unit'),
                      items: const [
                        DropdownMenuItem(value: 'pieces', child: Text('Pieces')),
                        DropdownMenuItem(value: 'kg', child: Text('Kg')),
                        DropdownMenuItem(value: 'boxes', child: Text('Boxes')),
                        DropdownMenuItem(value: 'sets', child: Text('Sets')),
                      ],
                      onChanged: (value) {
                        if (value != null) {
                          setState(() => _selectedUnit = value);
                        }
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppDimensions.md),
              CustomTextField(
                label: 'Notes (Optional)',
                controller: _descCtrl,
                maxLines: 2,
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(null),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: () {
            if (!(_formKey.currentState?.validate() ?? false)) return;
            Navigator.of(context).pop(
              _RequirementDraftResult(
                title: _titleCtrl.text.trim(),
                description: _descCtrl.text.trim().isEmpty
                    ? null
                    : _descCtrl.text.trim(),
                categoryId: _selectedCategoryId,
                itemName: _itemNameCtrl.text.trim(),
                requiredQuantity: int.parse(_qtyCtrl.text.trim()),
                unit: _selectedUnit,
              ),
            );
          },
          child: const Text('Publish'),
        ),
      ],
    );
  }
}
