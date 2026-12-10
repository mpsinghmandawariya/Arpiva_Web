import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/errors/failures.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../../../core/widgets/ngo_card.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../core/widgets/responsive_layout.dart';
import '../../../../core/widgets/search_field.dart';
import '../providers/donation_flow_provider.dart';
import '../widgets/donation_step_header.dart';

class NgoSelectionScreen extends ConsumerStatefulWidget {
  const NgoSelectionScreen({super.key});

  @override
  ConsumerState<NgoSelectionScreen> createState() => _NgoSelectionScreenState();
}

class _NgoSelectionScreenState extends ConsumerState<NgoSelectionScreen> {
  final _searchController = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ngosAsync = ref.watch(eligibleNgosProvider);
    final draft = ref.watch(donationFlowProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Select NGO')),
      body: SafeArea(
        child: ResponsivePageContainer(
          maxWidth: AppDimensions.maxWizardWidth,
          child: Column(
              children: [
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.all(AppDimensions.screenPadding),
                    children: [
                      const DonationStepHeader(
                        currentStep: 5,
                        totalSteps: 8,
                        title: 'Select a verified NGO',
                        subtitle:
                            'Only verified and active NGOs are eligible. Submitting sends your request for NGO review.',
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      SearchField(
                        controller: _searchController,
                        hintText: 'Search verified NGOs by name or city...',
                        onChanged: (val) => setState(() => _query = val.trim().toLowerCase()),
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      ngosAsync.when(
                        loading: () => const LoadingWidget(
                          message: 'Loading verified NGOs...',
                        ),
                        error: (error, _) => ErrorStateWidget(
                          message: error is Failure ? error.message : error.toString(),
                          onRetry: () => ref.invalidate(eligibleNgosProvider),
                        ),
                        data: (ngos) {
                          final filtered = ngos.where((ngo) {
                            if (_query.isEmpty) return true;
                            return ngo.name.toLowerCase().contains(_query) ||
                                ngo.location.toLowerCase().contains(_query) ||
                                ngo.acceptedCategories.any(
                                  (c) => c.toLowerCase().contains(_query),
                                );
                          }).toList();

                          if (filtered.isEmpty) {
                            return const EmptyStateWidget(
                              icon: Icons.apartment_outlined,
                              title: 'No Eligible NGOs Found',
                              subtitle:
                                  'No verified active NGOs matched your search criteria.',
                            );
                          }

                          return ResponsiveGrid(
                            tabletColumns: 2,
                            desktopColumns: 2,
                            children: [
                              for (final ngo in filtered)
                                NgoCard(
                                  name: ngo.name,
                                  location: ngo.location,
                                  acceptedCategories: ngo.acceptedCategories,
                                  isVerified: ngo.isVerified,
                                  imageUrl: ngo.imageUrl,
                                  isSelected: draft.selectedNgo?.id == ngo.id,
                                  requirementsSummary: ngo.requirements.isNotEmpty
                                      ? ngo.requirements
                                          .map((r) =>
                                              '${r.title} (${r.remainingQuantity} ${r.unit})')
                                          .join(' • ')
                                      : ngo.description,
                                  onSelect: () => ref
                                      .read(donationFlowProvider.notifier)
                                      .selectNgo(ngo),
                                ),
                            ],
                          );
                        },
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(AppDimensions.screenPadding),
                  child: PrimaryButton(
                    label: 'Continue to Pickup Schedule',
                    onPressed: draft.selectedNgo == null
                        ? null
                        : () => context.push(AppRoutes.pickupSchedule),
                  ),
                ),
              ],
            ),
        ),
      ),
    );
  }
}
