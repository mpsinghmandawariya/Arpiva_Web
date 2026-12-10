import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/custom_text_field.dart';
import '../../../../core/widgets/primary_button.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class PickupScheduleScreen extends ConsumerStatefulWidget {
  const PickupScheduleScreen({super.key});

  @override
  ConsumerState<PickupScheduleScreen> createState() =>
      _PickupScheduleScreenState();
}

class _PickupScheduleScreenState extends ConsumerState<PickupScheduleScreen> {
  static const List<String> _timeSlots = [
    '09:00 AM - 12:00 PM',
    '12:00 PM - 03:00 PM',
    '03:00 PM - 06:00 PM',
    '06:00 PM - 08:00 PM',
  ];

  late DateTime _selectedDate;
  late String _selectedSlot;
  late final TextEditingController _notesController;

  @override
  void initState() {
    super.initState();
    final draft = ref.read(donationFlowProvider);
    _selectedDate =
        draft.pickupDate ?? DateTime.now().add(const Duration(days: 1));
    _selectedSlot = draft.pickupTimeSlot ?? _timeSlots.first;
    _notesController = TextEditingController(text: draft.description ?? '');
  }

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: now,
      lastDate: now.add(const Duration(days: 30)),
    );
    if (picked != null) {
      setState(() => _selectedDate = picked);
    }
  }

  void _continueToReview() {
    ref.read(donationFlowProvider.notifier).setPickupSchedule(
          pickupDate: _selectedDate,
          pickupTimeSlot: _selectedSlot,
          description: _notesController.text.trim(),
        );
    context.push(AppRoutes.donationReview);
  }

  @override
  Widget build(BuildContext context) {
    final formattedDate = DateFormat.yMMMEd().format(_selectedDate);

    return Scaffold(
      appBar: AppBar(title: const Text('Pickup Schedule')),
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
                        currentStep: 6,
                        totalSteps: 8,
                        title: 'Schedule preferred pickup',
                        subtitle:
                            'Select your preferred date and time window. Confirmation occurs after NGO acceptance.',
                      ),
                      const SizedBox(height: AppDimensions.xl),
                      AppCard(
                        onTap: _pickDate,
                        child: Row(
                          children: [
                            const CircleAvatar(
                              backgroundColor: AppColors.primaryLight,
                              child: Icon(
                                Icons.calendar_today_rounded,
                                color: AppColors.primary,
                              ),
                            ),
                            const SizedBox(width: AppDimensions.md),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text('Preferred Pickup Date',
                                      style: AppTextStyles.bodySmall),
                                  const SizedBox(height: 2),
                                  Text(formattedDate,
                                      style: AppTextStyles.titleMedium),
                                ],
                              ),
                            ),
                            const Icon(Icons.edit_calendar_outlined,
                                color: AppColors.secondary),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppDimensions.sectionSpacing),
                      const Text('Preferred Time Slot',
                          style: AppTextStyles.titleMedium),
                      const SizedBox(height: AppDimensions.md),
                      for (final slot in _timeSlots) ...[
                        AppCard(
                          onTap: () => setState(() => _selectedSlot = slot),
                          borderColor: _selectedSlot == slot
                              ? AppColors.primary
                              : AppColors.border,
                          backgroundColor: _selectedSlot == slot
                              ? AppColors.primaryLight.withValues(alpha: 0.4)
                              : AppColors.surface,
                          child: Row(
                            children: [
                              const Icon(
                                Icons.access_time_rounded,
                                color: AppColors.primary,
                              ),
                              const SizedBox(width: AppDimensions.md),
                              Expanded(
                                child: Text(slot, style: AppTextStyles.bodyLarge),
                              ),
                              if (_selectedSlot == slot)
                                const Icon(
                                  Icons.check_circle_rounded,
                                  color: AppColors.primary,
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(height: AppDimensions.sm),
                      ],
                      const SizedBox(height: AppDimensions.md),
                      CustomTextField(
                        label: 'Pickup Instructions (Optional)',
                        hintText: 'Gate code, call on arrival, packing notes',
                        controller: _notesController,
                        maxLines: 2,
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  child: PrimaryButton(
                    label: 'Review Donation',
                    onPressed: _continueToReview,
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
