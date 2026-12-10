import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/secondary_button.dart';
import '../../domain/entities/donation_draft.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class AddItemScreen extends ConsumerStatefulWidget {
  const AddItemScreen({super.key});

  @override
  ConsumerState<AddItemScreen> createState() => _AddItemScreenState();
}

class _AddItemScreenState extends ConsumerState<AddItemScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _quantityController = TextEditingController(text: '1');
  final _descriptionController = TextEditingController();

  String _selectedUnit = 'pieces';
  ItemCondition _selectedCondition = ItemCondition.good;
  String? _editingLocalId;

  static const List<String> _units = [
    'pieces',
    'books',
    'notebooks',
    'sets',
    'kg',
    'packs',
    'boxes',
  ];

  @override
  void dispose() {
    _nameController.dispose();
    _quantityController.dispose();
    _descriptionController.dispose();
    super.dispose();
  }

  void _saveItemToList() {
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }
    final draft = ref.read(donationFlowProvider);
    final category = draft.selectedCategory;
    if (category == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select a category first.')),
      );
      return;
    }

    final quantity = int.parse(_quantityController.text.trim());
    final item = DonationDraftItem(
      localId: _editingLocalId ?? 'item-${DateTime.now().microsecondsSinceEpoch}',
      categoryId: category.id,
      categoryName: category.name,
      itemName: _nameController.text.trim(),
      description: _descriptionController.text.trim(),
      quantity: quantity,
      unit: _selectedUnit,
      condition: _selectedCondition,
    );

    final notifier = ref.read(donationFlowProvider.notifier);
    if (_editingLocalId != null) {
      notifier.updateItem(item);
    } else {
      notifier.addItem(item);
    }

    setState(() {
      _editingLocalId = null;
      _nameController.clear();
      _quantityController.text = '1';
      _descriptionController.clear();
      _selectedCondition = ItemCondition.good;
    });
  }

  void _startEdit(DonationDraftItem item) {
    setState(() {
      _editingLocalId = item.localId;
      _nameController.text = item.itemName;
      _quantityController.text = '${item.quantity}';
      _descriptionController.text = item.description ?? '';
      _selectedUnit = _units.contains(item.unit) ? item.unit : 'pieces';
      _selectedCondition = item.condition;
    });
  }

  void _continueNext() {
    final draft = ref.read(donationFlowProvider);
    if (draft.items.isEmpty) {
      if (_nameController.text.trim().isNotEmpty) {
        _saveItemToList();
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Please add at least one item before continuing.'),
          ),
        );
        return;
      }
    }

    if (ref.read(donationFlowProvider).items.isNotEmpty) {
      context.push(AppRoutes.imageUpload);
    }
  }

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(donationFlowProvider);
    final categoriesAsync = ref.watch(donationCategoriesProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Add Items')),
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
                        currentStep: 2,
                        totalSteps: 8,
                        title: 'What would you like to donate?',
                        subtitle:
                            'Add one or multiple items. You can edit or remove items anytime before submitting.',
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      AppCard(
                        child: Form(
                          key: _formKey,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              categoriesAsync.when(
                                loading: () => const LinearProgressIndicator(),
                                error: (_, __) => const SizedBox.shrink(),
                                data: (categories) => DropdownButtonFormField<String>(
                                  initialValue: draft.selectedCategory?.id,
                                  isExpanded: true,
                                  decoration: const InputDecoration(
                                    labelText: 'Category',
                                  ),
                                  items: categories
                                      .map(
                                        (cat) => DropdownMenuItem(
                                          value: cat.id,
                                          child: Text(cat.name),
                                        ),
                                      )
                                      .toList(),
                                  onChanged: (catId) {
                                    if (catId == null) return;
                                    final match = categories.firstWhere((c) => c.id == catId);
                                    ref
                                        .read(donationFlowProvider.notifier)
                                        .selectCategory(match);
                                  },
                                ),
                              ),
                              const SizedBox(height: AppDimensions.md),
                              CustomTextField(
                                label: 'Item Name',
                                hintText: 'e.g. Ruled Notebooks or Winter Sweater',
                                controller: _nameController,
                                validator: (value) {
                                  if (value == null || value.trim().length < 2) {
                                    return 'Enter an item name (at least 2 characters).';
                                  }
                                  return null;
                                },
                              ),
                              const SizedBox(height: AppDimensions.md),
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: CustomTextField(
                                      label: 'Quantity',
                                      controller: _quantityController,
                                      keyboardType: TextInputType.number,
                                      validator: (value) {
                                        final parsed = int.tryParse(value?.trim() ?? '');
                                        if (parsed == null || parsed < 1) {
                                          return 'Enter 1 or more.';
                                        }
                                        return null;
                                      },
                                    ),
                                  ),
                                  const SizedBox(width: AppDimensions.md),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        const Text('Unit',
                                            style: AppTextStyles.labelLarge),
                                        const SizedBox(height: AppDimensions.xs + 2),
                                        DropdownButtonFormField<String>(
                                          initialValue: _selectedUnit,
                                          isExpanded: true,
                                          items: _units
                                              .map(
                                                (u) => DropdownMenuItem(
                                                  value: u,
                                                  child: Text(u),
                                                ),
                                              )
                                              .toList(),
                                          onChanged: (val) {
                                            if (val != null) {
                                              setState(() => _selectedUnit = val);
                                            }
                                          },
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: AppDimensions.md),
                              const Text('Item Condition',
                                  style: AppTextStyles.labelLarge),
                              const SizedBox(height: AppDimensions.sm),
                              Wrap(
                                spacing: AppDimensions.sm,
                                children: ItemCondition.values
                                    .map(
                                      (cond) => ChoiceChip(
                                        label: Text(cond.label),
                                        selected: _selectedCondition == cond,
                                        selectedColor: AppColors.primaryLight,
                                        onSelected: (_) =>
                                            setState(() => _selectedCondition = cond),
                                      ),
                                    )
                                    .toList(),
                              ),
                              const SizedBox(height: AppDimensions.md),
                              CustomTextField(
                                label: 'Description (Optional)',
                                hintText: 'Size, age group, or packing details',
                                controller: _descriptionController,
                                maxLines: 2,
                              ),
                              const SizedBox(height: AppDimensions.lg),
                              SecondaryButton(
                                label: _editingLocalId != null
                                    ? 'Update Item'
                                    : 'Add Item to Donation',
                                icon: _editingLocalId != null
                                    ? Icons.check_rounded
                                    : Icons.add_rounded,
                                onPressed: _saveItemToList,
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (draft.items.isNotEmpty) ...[
                        const SizedBox(height: AppDimensions.sectionSpacing),
                        Text(
                          'Added Items (${draft.items.length})',
                          style: AppTextStyles.titleLarge,
                        ),
                        const SizedBox(height: AppDimensions.md),
                        for (final item in draft.items) ...[
                          AppCard(
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.itemName,
                                        style: AppTextStyles.titleMedium,
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${item.categoryName} • ${item.quantity} ${item.unit} • ${item.condition.label}',
                                        style: AppTextStyles.bodySmall,
                                      ),
                                    ],
                                  ),
                                ),
                                IconButton(
                                  tooltip: 'Edit item',
                                  onPressed: () => _startEdit(item),
                                  icon: const Icon(Icons.edit_outlined),
                                ),
                                IconButton(
                                  tooltip: 'Remove item',
                                  onPressed: () => ref
                                      .read(donationFlowProvider.notifier)
                                      .removeItem(item.localId),
                                  icon: const Icon(
                                    Icons.delete_outline_rounded,
                                    color: AppColors.error,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: AppDimensions.sm),
                        ],
                      ],
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  child: PrimaryButton(
                    label: 'Continue to Photos (${draft.items.length} items)',
                    onPressed: _continueNext,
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
