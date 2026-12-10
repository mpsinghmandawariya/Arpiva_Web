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
import '../../../../core/widgets/loading_widget.dart';
import '../../domain/entities/admin_entities.dart';
import '../providers/admin_panel_provider.dart';

class AdminComplaintsSection extends ConsumerStatefulWidget {
  const AdminComplaintsSection({super.key});

  @override
  ConsumerState<AdminComplaintsSection> createState() =>
      _AdminComplaintsSectionState();
}

class _AdminComplaintsSectionState
    extends ConsumerState<AdminComplaintsSection> {
  bool _isMutating = false;

  static const _statuses = [
    ('ALL', 'All'),
    ('OPEN', 'Open'),
    ('UNDER_REVIEW', 'Under Review'),
    ('IN_PROGRESS', 'In Progress'),
    ('RESOLVED', 'Resolved'),
    ('CLOSED', 'Closed'),
  ];

  Future<void> _openUpdateDialog(AdminComplaintEntity complaint) async {
    final result = await showDialog<_ComplaintUpdatePayload?>(
      context: context,
      builder: (_) => _ComplaintUpdateDialog(complaint: complaint),
    );
    if (result == null || !mounted) return;

    setState(() => _isMutating = true);
    try {
      await ref.read(adminPanelRemoteDataSourceProvider).updateComplaint(
            complaintId: complaint.id,
            status: result.status,
            internalNotes: result.internalNotes,
            resolutionNotes: result.resolutionNotes,
          );
      ref.invalidate(adminComplaintsProvider);
      ref.invalidate(adminDashboardProvider);
      ref.invalidate(adminAuditLogsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(
          SnackBar(content: Text('Complaint ${complaint.complaintCode} updated.')),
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

  @override
  Widget build(BuildContext context) {
    final activeStatus = ref.watch(adminComplaintsStatusFilterProvider);
    final complaintsAsync = ref.watch(adminComplaintsProvider);

    return Column(
      children: [
        SizedBox(
          height: 52,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.screenPadding,
              vertical: AppDimensions.xs,
            ),
            scrollDirection: Axis.horizontal,
            itemCount: _statuses.length,
            separatorBuilder: (_, __) => const SizedBox(width: AppDimensions.sm),
            itemBuilder: (context, index) {
              final (value, label) = _statuses[index];
              return ChoiceChip(
                label: Text(label),
                selected: activeStatus == value,
                onSelected: (_) => ref
                    .read(adminComplaintsStatusFilterProvider.notifier)
                    .setStatus(value),
              );
            },
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(adminComplaintsProvider);
              await ref.read(adminComplaintsProvider.future);
            },
            child: complaintsAsync.when(
              loading: () => const LoadingWidget(message: 'Loading complaints...'),
              error: (err, _) => ErrorStateWidget(
                message: err.toString(),
                onRetry: () => ref.invalidate(adminComplaintsProvider),
              ),
              data: (complaints) {
                if (complaints.isEmpty) {
                  return ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.support_agent_rounded,
                        title: 'No complaints in queue',
                        subtitle:
                            'Submitted donor, NGO, or picker support tickets will appear here.',
                      ),
                    ],
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  itemCount: complaints.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(height: AppDimensions.sm),
                  itemBuilder: (context, index) {
                    final c = complaints[index];
                    return AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  '${c.complaintCode} • ${c.subject}',
                                  style: AppTextStyles.titleMedium,
                                ),
                              ),
                              Chip(
                                label: Text(c.status),
                                backgroundColor: AppColors.primaryLight,
                              ),
                            ],
                          ),
                          Text(
                            'Category: ${c.category} • Filed by: ${c.filedByName}',
                            style: AppTextStyles.bodySmall,
                          ),
                          const SizedBox(height: AppDimensions.xs),
                          Text(c.description, style: AppTextStyles.bodyMedium),
                          if (c.resolutionNotes?.isNotEmpty == true) ...[
                            const SizedBox(height: AppDimensions.xs),
                            Text(
                              'Resolution: ${c.resolutionNotes}',
                              style: AppTextStyles.bodySmall.copyWith(
                                color: AppColors.success,
                              ),
                            ),
                          ],
                          const SizedBox(height: AppDimensions.sm),
                          Align(
                            alignment: Alignment.centerRight,
                            child: OutlinedButton(
                              onPressed: _isMutating
                                  ? null
                                  : () => _openUpdateDialog(c),
                              child: const Text('Manage Complaint'),
                            ),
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

class _ComplaintUpdatePayload {
  const _ComplaintUpdatePayload({
    required this.status,
    required this.internalNotes,
    required this.resolutionNotes,
  });

  final String status;
  final String internalNotes;
  final String resolutionNotes;
}

class _ComplaintUpdateDialog extends StatefulWidget {
  const _ComplaintUpdateDialog({required this.complaint});

  final AdminComplaintEntity complaint;

  @override
  State<_ComplaintUpdateDialog> createState() => _ComplaintUpdateDialogState();
}

class _ComplaintUpdateDialogState extends State<_ComplaintUpdateDialog> {
  final _formKey = GlobalKey<FormState>();
  late String _status = widget.complaint.status;
  late final TextEditingController _internalCtrl =
      TextEditingController(text: widget.complaint.internalNotes ?? '');
  late final TextEditingController _resolutionCtrl =
      TextEditingController(text: widget.complaint.resolutionNotes ?? '');

  @override
  void dispose() {
    _internalCtrl.dispose();
    _resolutionCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(
        'Manage ${widget.complaint.complaintCode}',
        style: AppTextStyles.titleLarge,
      ),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: _status,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Status'),
                items: const [
                  DropdownMenuItem(value: 'OPEN', child: Text('OPEN')),
                  DropdownMenuItem(
                    value: 'UNDER_REVIEW',
                    child: Text('UNDER_REVIEW'),
                  ),
                  DropdownMenuItem(
                    value: 'IN_PROGRESS',
                    child: Text('IN_PROGRESS'),
                  ),
                  DropdownMenuItem(value: 'RESOLVED', child: Text('RESOLVED')),
                  DropdownMenuItem(value: 'CLOSED', child: Text('CLOSED')),
                ],
                onChanged: (v) {
                  if (v != null) setState(() => _status = v);
                },
              ),
              const SizedBox(height: AppDimensions.md),
              CustomTextField(
                label: 'Internal Notes',
                controller: _internalCtrl,
                maxLines: 2,
              ),
              const SizedBox(height: AppDimensions.md),
              CustomTextField(
                label: 'Resolution Notes',
                controller: _resolutionCtrl,
                maxLines: 2,
                validator: (v) {
                  if ((_status == 'RESOLVED' || _status == 'CLOSED') &&
                      (v == null || v.trim().length < 3)) {
                    return 'Resolution notes required when resolving/closing';
                  }
                  return null;
                },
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
              _ComplaintUpdatePayload(
                status: _status,
                internalNotes: _internalCtrl.text.trim(),
                resolutionNotes: _resolutionCtrl.text.trim(),
              ),
            );
          },
          child: const Text('Save'),
        ),
      ],
    );
  }
}
