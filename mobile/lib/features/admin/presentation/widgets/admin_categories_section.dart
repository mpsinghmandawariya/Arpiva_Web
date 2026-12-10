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
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../domain/entities/admin_entities.dart';
import '../providers/admin_panel_provider.dart';

class AdminCategoriesSection extends ConsumerStatefulWidget {
  const AdminCategoriesSection({super.key});

  @override
  ConsumerState<AdminCategoriesSection> createState() =>
      _AdminCategoriesSectionState();
}

class _AdminCategoriesSectionState
    extends ConsumerState<AdminCategoriesSection> {
  bool _isMutating = false;

  Future<void> _openCategoryDialog({AdminCategoryEntity? existing}) async {
    final result = await showDialog<_CategoryDraft?>(
      context: context,
      builder: (_) => _CategoryFormDialog(existing: existing),
    );
    if (result == null || !mounted) return;

    setState(() => _isMutating = true);
    try {
      final ds = ref.read(adminPanelRemoteDataSourceProvider);
      if (existing == null) {
        await ds.createCategory(
          categoryName: result.name,
          description: result.description,
        );
      } else {
        await ds.updateCategory(
          id: existing.id,
          categoryName: result.name,
          description: result.description,
        );
      }
      ref.invalidate(adminCategoriesProvider);
      ref.invalidate(adminAuditLogsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(
          SnackBar(
            content: Text(
              existing == null ? 'Category added.' : 'Category updated.',
            ),
          ),
        );
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  Future<void> _toggleActive(AdminCategoryEntity cat) async {
    setState(() => _isMutating = true);
    try {
      await ref.read(adminPanelRemoteDataSourceProvider).updateCategory(
            id: cat.id,
            isActive: !cat.isActive,
          );
      ref.invalidate(adminCategoriesProvider);
      ref.invalidate(adminAuditLogsProvider);
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  Future<void> _deleteCategory(AdminCategoryEntity cat) async {
    final confirm = await ConfirmationDialog.show(
      context,
      title: 'Delete Category?',
      message: 'Delete "${cat.categoryName}" permanently?',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!confirm || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(adminPanelRemoteDataSourceProvider).deleteCategory(cat.id);
      ref.invalidate(adminCategoriesProvider);
      ref.invalidate(adminAuditLogsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text('${cat.categoryName} deleted.')));
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final catsAsync = ref.watch(adminCategoriesProvider);

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(AppDimensions.screenPadding),
          child: PrimaryButton(
            label: 'Add Category',
            icon: Icons.add_rounded,
            isLoading: _isMutating,
            onPressed: () => _openCategoryDialog(),
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(adminCategoriesProvider);
              await ref.read(adminCategoriesProvider.future);
            },
            child: catsAsync.when(
              loading: () => const LoadingWidget(message: 'Loading categories...'),
              error: (err, _) => ErrorStateWidget(
                message: err.toString(),
                onRetry: () => ref.invalidate(adminCategoriesProvider),
              ),
              data: (cats) {
                if (cats.isEmpty) {
                  return ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.category_outlined,
                        title: 'No categories defined',
                        subtitle: 'Add donation categories for donors and NGOs.',
                      ),
                    ],
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppDimensions.screenPadding,
                  ),
                  itemCount: cats.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(height: AppDimensions.sm),
                  itemBuilder: (context, index) {
                    final cat = cats[index];
                    return AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  cat.categoryName,
                                  style: AppTextStyles.titleMedium,
                                ),
                              ),
                              Chip(
                                label: Text(cat.isActive ? 'Active' : 'Inactive'),
                                backgroundColor: cat.isActive
                                    ? AppColors.successLight
                                    : AppColors.surfaceVariant,
                              ),
                            ],
                          ),
                          if (cat.description?.isNotEmpty == true)
                            Text(cat.description!, style: AppTextStyles.bodySmall),
                          Text(
                            'Referenced items: ${cat.referencedCount}',
                            style: AppTextStyles.bodySmall,
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          Wrap(
                            spacing: AppDimensions.sm,
                            children: [
                              OutlinedButton(
                                onPressed: _isMutating
                                    ? null
                                    : () => _openCategoryDialog(existing: cat),
                                child: const Text('Edit'),
                              ),
                              OutlinedButton(
                                onPressed: _isMutating
                                    ? null
                                    : () => _toggleActive(cat),
                                child: Text(
                                  cat.isActive ? 'Deactivate' : 'Activate',
                                ),
                              ),
                              if (cat.referencedCount == 0)
                                TextButton(
                                  onPressed: _isMutating
                                      ? null
                                      : () => _deleteCategory(cat),
                                  style: TextButton.styleFrom(
                                    foregroundColor: AppColors.error,
                                  ),
                                  child: const Text('Delete'),
                                ),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}

class _CategoryDraft {
  const _CategoryDraft({required this.name, required this.description});

  final String name;
  final String description;
}

class _CategoryFormDialog extends StatefulWidget {
  const _CategoryFormDialog({this.existing});

  final AdminCategoryEntity? existing;

  @override
  State<_CategoryFormDialog> createState() => _CategoryFormDialogState();
}

class _CategoryFormDialogState extends State<_CategoryFormDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtrl =
      TextEditingController(text: widget.existing?.categoryName ?? '');
  late final TextEditingController _descCtrl =
      TextEditingController(text: widget.existing?.description ?? '');

  @override
  void dispose() {
    _nameCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(
        widget.existing == null ? 'Add Category' : 'Edit Category',
        style: AppTextStyles.titleLarge,
      ),
      content: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CustomTextField(
              label: 'Category Name',
              controller: _nameCtrl,
              validator: (v) => v == null || v.trim().length < 2
                  ? 'Enter at least 2 characters'
                  : null,
            ),
            const SizedBox(height: AppDimensions.md),
            CustomTextField(
              label: 'Description',
              controller: _descCtrl,
              maxLines: 2,
            ),
          ],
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
              _CategoryDraft(
                name: _nameCtrl.text.trim(),
                description: _descCtrl.text.trim(),
              ),
            );
          },
          child: const Text('Save'),
        ),
      ],
    );
  }
}
