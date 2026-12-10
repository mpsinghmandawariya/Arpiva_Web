import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_text_styles.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/arpiva_logo.dart';
import '../../../../core/widgets/confirmation_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../authentication/presentation/providers/auth_provider.dart';
import '../../../ngo/domain/entities/ngo_management_entities.dart';
import '../../../picker/domain/entities/picker_entities.dart';
import '../../data/admin_remote_datasource.dart';
import '../providers/admin_panel_provider.dart';
import '../providers/admin_provider.dart';
import '../widgets/admin_audit_logs_section.dart';
import '../widgets/admin_categories_section.dart';
import '../widgets/admin_complaints_section.dart';
import '../widgets/admin_dashboard_section.dart';
import '../widgets/admin_donations_section.dart';
import '../widgets/admin_placeholder_section.dart';
import '../widgets/admin_reports_section.dart';
import '../widgets/admin_settings_section.dart';
import '../widgets/admin_users_section.dart';

enum AdminSection {
  dashboard('Dashboard', Icons.dashboard_outlined),
  users('Users', Icons.people_outline_rounded),
  ngos('NGOs', Icons.apartment_rounded),
  pickers('Pickers', Icons.badge_outlined),
  donations('Donations', Icons.inventory_2_outlined),
  assignments('Assignments', Icons.local_shipping_outlined),
  distribution('Distribution', Icons.fact_check_outlined),
  payments('Payments', Icons.payments_outlined),
  complaints('Complaints', Icons.support_agent_rounded),
  categories('Categories', Icons.category_outlined),
  reports('Reports', Icons.assessment_outlined),
  auditLogs('Audit Logs', Icons.history_edu_outlined),
  settings('Settings', Icons.settings_outlined);

  const AdminSection(this.label, this.icon);
  final String label;
  final IconData icon;
}

/// Unified responsive ARPIVA Admin Panel for Flutter Web & Mobile.
///
/// Desktop/tablet (>= 900dp) displays the full persistent 13-item sidebar
/// starting on Dashboard; narrow mobile viewports retain quick Verification &
/// Dispatch tabs (`NGOs`, `Pickers`, `Pickups`) plus full Drawer access to
/// every Admin Panel module.
class AdminNgoVerificationScreen extends ConsumerStatefulWidget {
  const AdminNgoVerificationScreen({super.key});

  @override
  ConsumerState<AdminNgoVerificationScreen> createState() =>
      _AdminNgoVerificationScreenState();
}

class _AdminNgoVerificationScreenState
    extends ConsumerState<AdminNgoVerificationScreen> {
  bool _isMutating = false;
  AdminSection _wideSection = AdminSection.dashboard;
  AdminSection? _narrowDrawerSection;

  static const _filters = [
    ('PENDING', 'Pending'),
    ('VERIFIED', 'Verified'),
    ('MORE_INFO_REQUIRED', 'Info Needed'),
    ('REJECTED', 'Rejected'),
    ('ALL', 'All'),
  ];

  Future<void> _confirmLogout() async {
    final confirmed = await ConfirmationDialog.show(
      context,
      title: 'Sign out?',
      message: 'Sign out of your ARPIVA Admin account?',
      confirmLabel: 'Sign Out',
      destructive: true,
    );
    if (confirmed && mounted) {
      await ref.read(authProvider.notifier).logout();
    }
  }

  Future<void> _approveNgo(MyNgoProfileEntity ngo) async {
    final confirm = await ConfirmationDialog.show(
      context,
      title: 'Verify NGO?',
      message:
          'Approve "${ngo.organizationName}" so donors can discover it and submit donations.',
      confirmLabel: 'Approve',
    );
    if (!confirm || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminRemoteDataSourceProvider).verifyNgo(
            ngoId: ngo.id,
            status: NgoVerificationStatus.verified,
          ),
      '${ngo.organizationName} verified.',
      invalidateProviders: [adminNgosProvider, adminDashboardProvider],
    );
  }

  Future<void> _rejectNgo(MyNgoProfileEntity ngo) async {
    final reason = await ConfirmationDialog.promptText(
      context,
      title: 'Reject NGO Verification',
      subtitle: 'Provide a clear rejection reason for "${ngo.organizationName}".',
      fieldLabel: 'Rejection Reason',
      hintText: 'e.g., Missing registration document',
      confirmLabel: 'Reject',
      destructive: true,
    );
    if (reason == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminRemoteDataSourceProvider).verifyNgo(
            ngoId: ngo.id,
            status: NgoVerificationStatus.rejected,
            reason: reason,
          ),
      '${ngo.organizationName} rejected.',
      invalidateProviders: [adminNgosProvider, adminDashboardProvider],
    );
  }

  Future<void> _requestNgoInfo(MyNgoProfileEntity ngo) async {
    final reason = await ConfirmationDialog.promptText(
      context,
      title: 'Request Additional Information',
      subtitle: 'Specify what details "${ngo.organizationName}" should upload.',
      fieldLabel: 'Information Requested',
      hintText: 'e.g., Please upload signed 12A certificate',
      confirmLabel: 'Send Request',
    );
    if (reason == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminPanelRemoteDataSourceProvider).requestNgoInfo(
            ngoId: ngo.id,
            reason: reason,
          ),
      'Info request sent to ${ngo.organizationName}.',
      invalidateProviders: [adminNgosProvider, adminAuditLogsProvider],
    );
  }

  Future<void> _toggleNgoActive(MyNgoProfileEntity ngo) async {
    final suspending = ngo.isActive;
    final reason = await ConfirmationDialog.promptText(
      context,
      title: suspending ? 'Suspend NGO?' : 'Reactivate NGO?',
      subtitle: suspending
          ? 'Suspended NGOs cannot accept new donations.'
          : 'Allow "${ngo.organizationName}" to resume operations.',
      fieldLabel: 'Reason',
      confirmLabel: suspending ? 'Suspend' : 'Reactivate',
      destructive: suspending,
    );
    if (reason == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminPanelRemoteDataSourceProvider).updateNgoStatus(
            ngoId: ngo.id,
            isActive: !ngo.isActive,
            reason: reason,
          ),
      '${ngo.organizationName} ${suspending ? 'suspended' : 'reactivated'}.',
      invalidateProviders: [adminNgosProvider, adminAuditLogsProvider],
    );
  }

  Future<void> _configureNgoUpi(MyNgoProfileEntity ngo) async {
    final upiCtrl = TextEditingController(text: ngo.upiId ?? '');
    final merchantCtrl = TextEditingController(
      text: ngo.upiMerchantName ?? ngo.organizationName,
    );
    final formKey = GlobalKey<FormState>();

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: Text('Configure UPI ID • ${ngo.organizationName}'),
        content: SizedBox(
          width: 400,
          child: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextFormField(
                  controller: upiCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Verified NGO UPI ID',
                    hintText: 'e.g. sevavidya@okicici',
                  ),
                  validator: (v) {
                    final trimmed = v?.trim() ?? '';
                    if (!RegExp(r'^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$')
                        .hasMatch(trimmed)) {
                      return 'Enter a valid UPI ID (example@bank)';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: AppDimensions.sm),
                TextFormField(
                  controller: merchantCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Display / Payee Name (Optional)',
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(0, 42)),
            onPressed: () {
              if (formKey.currentState?.validate() ?? false) {
                Navigator.of(dialogCtx).pop(true);
              }
            },
            child: const Text('Save UPI ID'),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;
    final upi = upiCtrl.text.trim();
    final merchant = merchantCtrl.text.trim();
    await _runAdminAction(
      () => ref.read(dioClientProvider).patch<Map<String, dynamic>>(
        ApiEndpoints.adminNgoUpi(ngo.id),
        data: {
          'upiId': upi,
          if (merchant.isNotEmpty) 'upiMerchantName': merchant,
        },
      ),
      'Configured UPI ID ($upi) for ${ngo.organizationName}.',
      invalidateProviders: [adminNgosProvider, adminAuditLogsProvider],
    );
  }

  Future<void> _approvePicker(PickerProfileEntity picker) async {
    final confirm = await ConfirmationDialog.show(
      context,
      title: 'Verify Picker?',
      message: 'Approve "${picker.fullName}" to receive pickup assignments.',
      confirmLabel: 'Approve',
    );
    if (!confirm || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminRemoteDataSourceProvider).verifyPicker(
            pickerId: picker.id,
            status: NgoVerificationStatus.verified,
          ),
      '${picker.fullName} verified.',
      invalidateProviders: [
        adminPickersProvider,
        adminAvailablePickersProvider,
        adminDashboardProvider,
      ],
    );
  }

  Future<void> _rejectPicker(PickerProfileEntity picker) async {
    final reason = await ConfirmationDialog.promptText(
      context,
      title: 'Reject Picker Verification',
      subtitle: 'Provide a rejection reason for "${picker.fullName}".',
      fieldLabel: 'Rejection Reason',
      hintText: 'e.g., Unreadable identity proof',
      confirmLabel: 'Reject',
      destructive: true,
    );
    if (reason == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminRemoteDataSourceProvider).verifyPicker(
            pickerId: picker.id,
            status: NgoVerificationStatus.rejected,
            reason: reason,
          ),
      '${picker.fullName} rejected.',
      invalidateProviders: [
        adminPickersProvider,
        adminAvailablePickersProvider,
        adminDashboardProvider,
      ],
    );
  }

  Future<void> _togglePickerActive(PickerProfileEntity picker) async {
    final suspending = picker.isActive;
    final reason = await ConfirmationDialog.promptText(
      context,
      title: suspending ? 'Suspend Picker?' : 'Reactivate Picker?',
      subtitle: suspending
          ? 'Suspended pickers cannot receive new pickup assignments.'
          : 'Reactivate "${picker.fullName}".',
      fieldLabel: 'Reason',
      confirmLabel: suspending ? 'Suspend' : 'Reactivate',
      destructive: suspending,
    );
    if (reason == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminPanelRemoteDataSourceProvider).updatePickerStatus(
            pickerId: picker.id,
            isActive: !picker.isActive,
            reason: reason,
          ),
      '${picker.fullName} ${suspending ? 'suspended' : 'reactivated'}.',
      invalidateProviders: [
        adminPickersProvider,
        adminAvailablePickersProvider,
        adminAuditLogsProvider,
      ],
    );
  }

  Future<void> _assignPickerToDonation(
    AdminUnassignedDonationEntity donation,
    List<PickerProfileEntity> availablePickers,
  ) async {
    if (availablePickers.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No verified available pickers found right now.'),
        ),
      );
      return;
    }

    final selected = await showDialog<PickerProfileEntity?>(
      context: context,
      builder: (_) => _PickerSelectDialog(
        title: 'Assign Picker to ${donation.donationCode}',
        pickers: availablePickers,
      ),
    );
    if (selected == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminRemoteDataSourceProvider).assignPicker(
            donationId: donation.id,
            pickerId: selected.id,
          ),
      'Assigned ${selected.fullName} to ${donation.donationCode}.',
      invalidateProviders: [
        adminUnassignedDonationsProvider,
        adminAssignmentsProvider,
        adminDashboardProvider,
      ],
    );
  }

  Future<void> _reassign(
    PickerAssignmentEntity assignment,
    List<PickerProfileEntity> availablePickers,
  ) async {
    final candidates =
        availablePickers.where((p) => p.id != assignment.pickerId).toList();
    if (candidates.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No other available pickers to assign.')),
      );
      return;
    }

    final selected = await showDialog<PickerProfileEntity?>(
      context: context,
      builder: (_) => _PickerSelectDialog(
        title: 'Reassign ${assignment.donationCode}',
        pickers: candidates,
      ),
    );
    if (selected == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminRemoteDataSourceProvider).reassignPicker(
            assignmentId: assignment.id,
            pickerId: selected.id,
            reason: 'Reassigned by Admin',
          ),
      'Reassigned ${assignment.donationCode} to ${selected.fullName}.',
      invalidateProviders: [
        adminAssignmentsProvider,
        adminUnassignedDonationsProvider,
        adminAuditLogsProvider,
      ],
    );
  }

  Future<void> _cancelAssignment(PickerAssignmentEntity assignment) async {
    final reason = await ConfirmationDialog.promptText(
      context,
      title: 'Cancel Pickup Assignment?',
      subtitle:
          'Cancel current assignment for ${assignment.donationCode} and return it to unassigned queue.',
      fieldLabel: 'Cancellation Reason',
      hintText: 'e.g., Picker unavailable',
      confirmLabel: 'Cancel Assignment',
      destructive: true,
    );
    if (reason == null || !mounted) return;

    await _runAdminAction(
      () => ref.read(adminRemoteDataSourceProvider).cancelAssignment(
            assignmentId: assignment.id,
            reason: reason,
          ),
      'Assignment cancelled.',
      invalidateProviders: [
        adminAssignmentsProvider,
        adminUnassignedDonationsProvider,
        adminAuditLogsProvider,
      ],
    );
  }

  Future<void> _runAdminAction(
    Future<void> Function() action,
    String successMessage, {
    required List<ProviderOrFamily> invalidateProviders,
  }) async {
    setState(() => _isMutating = true);
    try {
      await action();
      for (final p in invalidateProviders) {
        ref.invalidate(p);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(successMessage)));
    } on Failure catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _isMutating = false);
    }
  }

  Widget _buildSectionBody(AdminSection section) {
    return switch (section) {
      AdminSection.dashboard => const AdminDashboardSection(),
      AdminSection.users => const AdminUsersSection(),
      AdminSection.ngos => _buildNgoTab(),
      AdminSection.pickers => _buildPickersTab(),
      AdminSection.donations => const AdminDonationsSection(),
      AdminSection.assignments => _buildPickupsTab(),
      AdminSection.distribution => AdminPlaceholderSection(
          title: 'Distribution & Completion Monitoring',
          icon: Icons.fact_check_outlined,
          provider: adminDistributionsPlaceholderProvider,
        ),
      AdminSection.payments => AdminPlaceholderSection(
          title: 'Payment & Refund Monitoring',
          icon: Icons.payments_outlined,
          provider: adminPaymentsPlaceholderProvider,
        ),
      AdminSection.complaints => const AdminComplaintsSection(),
      AdminSection.categories => const AdminCategoriesSection(),
      AdminSection.reports => const AdminReportsSection(),
      AdminSection.auditLogs => const AdminAuditLogsSection(),
      AdminSection.settings => const AdminSettingsSection(),
    };
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isWide = constraints.maxWidth >= 900;
        if (isWide) {
          return _buildDesktopAdminPanel();
        }
        return _buildNarrowAdminScaffold();
      },
    );
  }

  Widget _buildDesktopAdminPanel() {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: Row(
        children: [
          _AdminSidebar(
            selectedSection: _wideSection,
            onSelect: (section) => setState(() => _wideSection = section),
            onLogout: _confirmLogout,
          ),
          Expanded(
            child: Column(
              children: [
                Container(
                  height: 60,
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppDimensions.lg,
                  ),
                  decoration: const BoxDecoration(
                    color: AppColors.surface,
                    border: Border(
                      bottom: BorderSide(color: AppColors.border),
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        _wideSection.icon,
                        color: AppColors.primary,
                      ),
                      const SizedBox(width: AppDimensions.sm),
                      Text(
                        _wideSection.label,
                        style: AppTextStyles.titleLarge,
                      ),
                      const Spacer(),
                      const Text(
                        'ARPIVA Admin Panel',
                        style: AppTextStyles.bodySmall,
                      ),
                    ],
                  ),
                ),
                Expanded(child: _buildSectionBody(_wideSection)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNarrowAdminScaffold() {
    final activeDrawerSection = _narrowDrawerSection;
    if (activeDrawerSection != null) {
      return Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppBar(
          title: Text('Admin • ${activeDrawerSection.label}'),
          actions: [
            IconButton(
              tooltip: 'Verification & Dispatch Tabs',
              icon: const Icon(Icons.tab_rounded),
              onPressed: () => setState(() => _narrowDrawerSection = null),
            ),
            IconButton(
              tooltip: 'Logout',
              icon: const Icon(Icons.logout_rounded),
              onPressed: _confirmLogout,
            ),
          ],
        ),
        drawer: Drawer(
          child: _AdminSidebar(
            selectedSection: activeDrawerSection,
            onSelect: (section) {
              Navigator.of(context).pop();
              setState(() => _narrowDrawerSection = section);
            },
            onLogout: _confirmLogout,
          ),
        ),
        body: _buildSectionBody(activeDrawerSection),
      );
    }

    return DefaultTabController(
      length: 3,
      child: Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppBar(
          title: const Row(
            children: [
              ArpivaLogo(size: 32, showWordmark: false),
              SizedBox(width: AppDimensions.sm),
              Flexible(
                child: Text(
                  'ARPIVA Admin Verification',
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          bottom: const TabBar(
            tabs: [
              Tab(text: 'NGOs'),
              Tab(text: 'Pickers'),
              Tab(text: 'Pickups'),
            ],
          ),
          actions: [
            IconButton(
              tooltip: 'Logout',
              icon: const Icon(Icons.logout_rounded),
              onPressed: _confirmLogout,
            ),
          ],
        ),
        drawer: Drawer(
          child: _AdminSidebar(
            selectedSection: AdminSection.ngos,
            onSelect: (section) {
              Navigator.of(context).pop();
              setState(() => _narrowDrawerSection = section);
            },
            onLogout: _confirmLogout,
          ),
        ),
        body: TabBarView(
          children: [
            _buildNgoTab(),
            _buildPickersTab(),
            _buildPickupsTab(),
          ],
        ),
      ),
    );
  }

  Widget _buildNgoTab() {
    final activeFilter = ref.watch(adminNgoStatusFilterProvider);
    final ngosAsync = ref.watch(adminNgosProvider);

    return Column(
      children: [
        _FilterStrip(
          filters: _filters,
          activeFilter: activeFilter,
          onSelect: (val) =>
              ref.read(adminNgoStatusFilterProvider.notifier).setFilter(val),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(adminNgosProvider);
              await ref.read(adminNgosProvider.future);
            },
            child: ngosAsync.when(
              loading: () => const LoadingWidget(message: 'Loading NGOs...'),
              error: (err, _) => ErrorStateWidget(
                message: err.toString(),
                onRetry: () => ref.invalidate(adminNgosProvider),
              ),
              data: (ngos) {
                if (ngos.isEmpty) {
                  return ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.verified_user_outlined,
                        title: 'No NGOs in this queue',
                        subtitle:
                            'Submitted NGO verification requests will appear here.',
                      ),
                    ],
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  itemCount: ngos.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(height: AppDimensions.md),
                  itemBuilder: (context, index) {
                    final ngo = ngos[index];
                    return AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  ngo.organizationName,
                                  style: AppTextStyles.titleMedium,
                                ),
                              ),
                              _VerificationChip(status: ngo.verificationStatus),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.xs),
                          Text(
                            '${ngo.location}${ngo.registrationNumber != null ? ' • Reg: ${ngo.registrationNumber}' : ''}${ngo.isActive ? '' : ' • SUSPENDED'}',
                            style: AppTextStyles.bodySmall,
                          ),
                          const SizedBox(height: AppDimensions.sm),
                          Text(ngo.description, style: AppTextStyles.bodyMedium),
                          const SizedBox(height: AppDimensions.sm),
                          Text(
                            'Documents uploaded: ${ngo.documents.length}',
                            style: AppTextStyles.bodySmall.copyWith(
                              color: AppColors.primary,
                            ),
                          ),
                          const SizedBox(height: AppDimensions.md),
                          if (ngo.verificationStatus !=
                              NgoVerificationStatus.verified)
                            Wrap(
                              spacing: AppDimensions.sm,
                              runSpacing: AppDimensions.xs,
                              children: [
                                OutlinedButton(
                                  onPressed: _isMutating
                                      ? null
                                      : () => _rejectNgo(ngo),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: AppColors.error,
                                    side: const BorderSide(
                                      color: AppColors.error,
                                    ),
                                  ),
                                  child: const Text('Reject'),
                                ),
                                OutlinedButton(
                                  onPressed: _isMutating
                                      ? null
                                      : () => _requestNgoInfo(ngo),
                                  child: const Text('Request Info'),
                                ),
                                FilledButton(
                                  onPressed: _isMutating
                                      ? null
                                      : () => _approveNgo(ngo),
                                  child: const Text('Approve'),
                                ),
                              ],
                            )
                          else
                            Wrap(
                              spacing: AppDimensions.sm,
                              runSpacing: AppDimensions.xs,
                              children: [
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                  ),
                                  onPressed: _isMutating
                                      ? null
                                      : () => _toggleNgoActive(ngo),
                                  child: Text(
                                    ngo.isActive
                                        ? 'Suspend NGO'
                                        : 'Reactivate NGO',
                                  ),
                                ),
                                FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                  ),
                                  onPressed: _isMutating
                                      ? null
                                      : () => _configureNgoUpi(ngo),
                                  icon: const Icon(Icons.qr_code_2_rounded,
                                      size: 18),
                                  label: Text(
                                    ngo.upiId != null && ngo.upiId!.isNotEmpty
                                        ? 'UPI: ${ngo.upiId}'
                                        : 'Configure UPI ID',
                                  ),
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

  Widget _buildPickersTab() {
    final activeFilter = ref.watch(adminPickerStatusFilterProvider);
    final pickersAsync = ref.watch(adminPickersProvider);
    const pickerFilters = [
      ('PENDING', 'Pending'),
      ('VERIFIED', 'Verified'),
      ('REJECTED', 'Rejected'),
      ('ALL', 'All'),
    ];

    return Column(
      children: [
        _FilterStrip(
          filters: pickerFilters,
          activeFilter: activeFilter,
          onSelect: (val) =>
              ref.read(adminPickerStatusFilterProvider.notifier).setFilter(val),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(adminPickersProvider);
              await ref.read(adminPickersProvider.future);
            },
            child: pickersAsync.when(
              loading: () => const LoadingWidget(message: 'Loading pickers...'),
              error: (err, _) => ErrorStateWidget(
                message: err.toString(),
                onRetry: () => ref.invalidate(adminPickersProvider),
              ),
              data: (pickers) {
                if (pickers.isEmpty) {
                  return ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: const [
                      EmptyStateWidget(
                        icon: Icons.badge_outlined,
                        title: 'No pickers in this queue',
                        subtitle:
                            'Submitted picker verification profiles appear here.',
                      ),
                    ],
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  itemCount: pickers.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(height: AppDimensions.md),
                  itemBuilder: (context, index) {
                    final picker = pickers[index];
                    return AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  picker.fullName,
                                  style: AppTextStyles.titleMedium,
                                ),
                              ),
                              _VerificationChip(
                                status: picker.verificationStatus,
                              ),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.xs),
                          Text(
                            '${picker.city} (${picker.pincode}) • ${picker.mobile}${picker.isActive ? '' : ' • SUSPENDED'}',
                            style: AppTextStyles.bodySmall,
                          ),
                          const SizedBox(height: AppDimensions.xs),
                          Text(
                            'Available: ${picker.isAvailable ? 'Yes' : 'No'} • Docs: ${picker.documents.length}',
                            style: AppTextStyles.bodySmall.copyWith(
                              color: AppColors.primary,
                            ),
                          ),
                          const SizedBox(height: AppDimensions.md),
                          if (picker.verificationStatus !=
                              NgoVerificationStatus.verified)
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton(
                                    onPressed: _isMutating
                                        ? null
                                        : () => _rejectPicker(picker),
                                    style: OutlinedButton.styleFrom(
                                      foregroundColor: AppColors.error,
                                      side: const BorderSide(
                                        color: AppColors.error,
                                      ),
                                    ),
                                    child: const Text('Reject'),
                                  ),
                                ),
                                const SizedBox(width: AppDimensions.sm),
                                Expanded(
                                  child: FilledButton(
                                    onPressed: _isMutating
                                        ? null
                                        : () => _approvePicker(picker),
                                    child: const Text('Approve'),
                                  ),
                                ),
                              ],
                            )
                          else
                            OutlinedButton(
                              onPressed: _isMutating
                                  ? null
                                  : () => _togglePickerActive(picker),
                              child: Text(
                                picker.isActive
                                    ? 'Suspend Picker'
                                    : 'Reactivate Picker',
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

  Widget _buildPickupsTab() {
    final unassignedAsync = ref.watch(adminUnassignedDonationsProvider);
    final assignmentsAsync = ref.watch(adminAssignmentsProvider);
    final availablePickers =
        ref.watch(adminAvailablePickersProvider).valueOrNull ?? const [];

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(adminUnassignedDonationsProvider);
        ref.invalidate(adminAssignmentsProvider);
        ref.invalidate(adminAvailablePickersProvider);
      },
      child: ListView(
        padding: const EdgeInsets.all(AppDimensions.screenPadding),
        children: [
          const Text(
            'Accepted Donations Awaiting Picker',
            style: AppTextStyles.titleLarge,
          ),
          const SizedBox(height: AppDimensions.sm),
          unassignedAsync.when(
            loading: () => const LoadingWidget(message: 'Loading queue...'),
            error: (err, _) => ErrorStateWidget(
              message: err.toString(),
              onRetry: () => ref.invalidate(adminUnassignedDonationsProvider),
            ),
            data: (donations) {
              if (donations.isEmpty) {
                return const AppCard(
                  child: Text(
                    'All NGO-accepted donations currently have pickers assigned.',
                    style: AppTextStyles.bodyMedium,
                  ),
                );
              }

              return Column(
                children: donations
                    .map(
                      (donation) => Padding(
                        padding: const EdgeInsets.only(bottom: AppDimensions.sm),
                        child: AppCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${donation.donationCode} -> ${donation.ngoName}',
                                style: AppTextStyles.titleMedium,
                              ),
                              const SizedBox(height: 2),
                              Text(
                                'Donor: ${donation.donorName} • ${donation.pickupAddress}',
                                style: AppTextStyles.bodySmall,
                              ),
                              const SizedBox(height: AppDimensions.sm),
                              FilledButton.icon(
                                onPressed: _isMutating
                                    ? null
                                    : () => _assignPickerToDonation(
                                          donation,
                                          availablePickers,
                                        ),
                                icon: const Icon(Icons.person_add_alt_1_rounded),
                                label: const Text('Assign Picker'),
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
          const SizedBox(height: AppDimensions.lg),
          const Text(
            'Active & Recent Assignments',
            style: AppTextStyles.titleLarge,
          ),
          const SizedBox(height: AppDimensions.sm),
          assignmentsAsync.when(
            loading: () => const LoadingWidget(message: 'Loading assignments...'),
            error: (err, _) => ErrorStateWidget(
              message: err.toString(),
              onRetry: () => ref.invalidate(adminAssignmentsProvider),
            ),
            data: (assignments) {
              if (assignments.isEmpty) {
                return const AppCard(
                  child: Text(
                    'No pickup assignments recorded yet.',
                    style: AppTextStyles.bodyMedium,
                  ),
                );
              }

              return Column(
                children: assignments.map((assignment) {
                  final canModify =
                      assignment.status == AssignmentStatus.assigned ||
                          assignment.status == AssignmentStatus.accepted ||
                          assignment.status == AssignmentStatus.arrivedPickup ||
                          assignment.status == AssignmentStatus.failed;

                  return Padding(
                    padding: const EdgeInsets.only(bottom: AppDimensions.sm),
                    child: AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  assignment.donationCode,
                                  style: AppTextStyles.titleMedium,
                                ),
                              ),
                              Text(
                                assignment.status.label,
                                style: AppTextStyles.labelSmall.copyWith(
                                  color: AppColors.primary,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Picker: ${assignment.pickerName ?? 'Assigned'} • NGO: ${assignment.ngoName}',
                            style: AppTextStyles.bodySmall,
                          ),
                          if (canModify) ...[
                            const SizedBox(height: AppDimensions.sm),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton(
                                    onPressed: _isMutating
                                        ? null
                                        : () => _cancelAssignment(assignment),
                                    child: const Text('Cancel'),
                                  ),
                                ),
                                const SizedBox(width: AppDimensions.sm),
                                Expanded(
                                  child: FilledButton(
                                    onPressed: _isMutating
                                        ? null
                                        : () => _reassign(
                                              assignment,
                                              availablePickers,
                                            ),
                                    child: const Text('Reassign'),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                  );
                }).toList(),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _AdminSidebar extends StatelessWidget {
  const _AdminSidebar({
    required this.selectedSection,
    required this.onSelect,
    required this.onLogout,
  });

  final AdminSection selectedSection;
  final ValueChanged<AdminSection> onSelect;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 248,
      child: Material(
        color: AppColors.surface,
        child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(AppDimensions.lg),
            decoration: const BoxDecoration(
              border: Border(bottom: BorderSide(color: AppColors.border)),
            ),
            child: const Row(
              children: [
                ArpivaLogo(size: 34, showWordmark: false),
                SizedBox(width: AppDimensions.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('ARPIVA Admin', style: AppTextStyles.titleMedium),
                      Text('Control Center', style: AppTextStyles.bodySmall),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(vertical: AppDimensions.sm),
              children: [
                for (final section in AdminSection.values)
                  ListTile(
                    dense: true,
                    selected: section == selectedSection,
                    selectedTileColor: AppColors.primaryLight,
                    selectedColor: AppColors.primary,
                    leading: Icon(section.icon, size: 20),
                    title: Text(section.label),
                    onTap: () => onSelect(section),
                  ),
              ],
            ),
          ),
          const Divider(height: 1),
          ListTile(
            leading: const Icon(Icons.logout_rounded, color: AppColors.error),
            title: Text(
              'Logout',
              style: AppTextStyles.labelLarge.copyWith(color: AppColors.error),
            ),
            onTap: onLogout,
          ),
        ],
        ),
      ),
    );
  }
}

class _FilterStrip extends StatelessWidget {
  const _FilterStrip({
    required this.filters,
    required this.activeFilter,
    required this.onSelect,
  });

  final List<(String, String)> filters;
  final String activeFilter;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 52,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPadding,
          vertical: AppDimensions.xs,
        ),
        scrollDirection: Axis.horizontal,
        itemCount: filters.length,
        separatorBuilder: (_, __) => const SizedBox(width: AppDimensions.sm),
        itemBuilder: (context, index) {
          final (value, label) = filters[index];
          return ChoiceChip(
            label: Text(label),
            selected: activeFilter == value,
            onSelected: (_) => onSelect(value),
          );
        },
      ),
    );
  }
}

class _PickerSelectDialog extends StatelessWidget {
  const _PickerSelectDialog({
    required this.title,
    required this.pickers,
  });

  final String title;
  final List<PickerProfileEntity> pickers;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(title, style: AppTextStyles.titleLarge),
      content: SizedBox(
        width: double.maxFinite,
        child: ListView.separated(
          shrinkWrap: true,
          itemCount: pickers.length,
          separatorBuilder: (_, __) => const Divider(height: 1),
          itemBuilder: (context, index) {
            final picker = pickers[index];
            return ListTile(
              title: Text(picker.fullName),
              subtitle: Text('${picker.city} • ${picker.mobile}'),
              onTap: () => Navigator.of(context).pop(picker),
            );
          },
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(null),
          child: const Text('Cancel'),
        ),
      ],
    );
  }
}

class _VerificationChip extends StatelessWidget {
  const _VerificationChip({required this.status});

  final NgoVerificationStatus status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (status) {
      NgoVerificationStatus.verified => (AppColors.successLight, AppColors.success),
      NgoVerificationStatus.moreInfoRequired => (
          AppColors.infoLight,
          AppColors.info,
        ),
      NgoVerificationStatus.rejected => (AppColors.errorLight, AppColors.error),
      NgoVerificationStatus.pending => (AppColors.warningLight, AppColors.warning),
    };

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.sm,
        vertical: AppDimensions.xs,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
      ),
      child: Text(
        status.label,
        style: AppTextStyles.labelSmall.copyWith(color: fg),
      ),
    );
  }
}
