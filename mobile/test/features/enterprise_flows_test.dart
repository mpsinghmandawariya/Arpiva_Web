import 'dart:typed_data';

import 'package:arpiva/core/theme/app_theme.dart';
import 'package:arpiva/features/history/domain/entities/donation_record_entity.dart';
import 'package:arpiva/features/history/presentation/providers/history_provider.dart';
import 'package:arpiva/features/history/presentation/screens/donation_details_screen.dart';
import 'package:arpiva/features/ngo/domain/entities/ngo_management_entities.dart';
import 'package:arpiva/features/ngo/domain/repositories/ngo_management_repository.dart';
import 'package:arpiva/features/ngo/presentation/providers/ngo_management_provider.dart';
import 'package:arpiva/features/ngo/presentation/screens/ngo_pickers_screen.dart';
import 'package:arpiva/features/picker/domain/entities/picker_entities.dart';
import 'package:arpiva/features/picker/domain/repositories/picker_repository.dart';
import 'package:arpiva/features/picker/presentation/providers/picker_provider.dart';
import 'package:arpiva/features/picker/presentation/screens/picker_dashboard_screen.dart';
import 'package:arpiva/shared/enums/donation_status.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _TestNgoRepo implements NgoManagementRepository {
  final List<NgoPickerEntity> pickers = [
    const NgoPickerEntity(
      id: 'picker-1',
      userId: 'u-p1',
      fullName: 'Vikram Singh',
      email: 'vikram@ngo.org',
      mobile: '9876543210',
      addressLine: 'Sector 4',
      city: 'Jaipur',
      pincode: '302001',
      isAvailable: true,
      isActive: true,
      isVerified: true,
    ),
  ];

  @override
  Future<MyNgoProfileEntity?> getMyNgo() async => const MyNgoProfileEntity(
        id: 'ngo-1',
        organizationName: 'Seva Vidya Foundation',
        description: 'Education NGO',
        location: 'Jaipur, Rajasthan',
        acceptedCategories: ['Books'],
        verificationStatus: NgoVerificationStatus.verified,
        isVerified: true,
        isActive: true,
      );

  @override
  Future<List<NgoPickerEntity>> getPickers() async => List.of(pickers);

  @override
  Future<NgoPickerEntity> addPicker({
    required String fullName,
    required String email,
    required String mobile,
    required String password,
    required String addressLine,
    required String city,
    required String pincode,
  }) async {
    final added = NgoPickerEntity(
      id: 'picker-${pickers.length + 1}',
      userId: 'u-p-new',
      fullName: fullName,
      email: email,
      mobile: mobile,
      addressLine: addressLine,
      city: city,
      pincode: pincode,
      isAvailable: true,
      isActive: true,
      isVerified: true,
    );
    pickers.add(added);
    return added;
  }

  @override
  Future<NgoIncomingDonationEntity> acceptDonation(String donationId, {String? remarks}) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> assignPicker(String donationId, {required String pickerId, String? notes}) =>
      throw UnimplementedError();
  @override
  Future<void> closeRequirement(String requirementId) => throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> confirmReceipt(String donationId, {String? remarks}) =>
      throw UnimplementedError();
  @override
  Future<NgoRequirementGroupEntity> createRequirement({required String title, String? description, required String categoryId, required String itemName, required int requiredQuantity, required String unit}) =>
      throw UnimplementedError();
  @override
  Future<List<NgoIncomingDonationEntity>> getIncomingDonations({String? status}) async => const [];
  @override
  Future<List<NgoRequirementGroupEntity>> getMyRequirements() async => const [];
  @override
  Future<NgoDashboardStatsEntity> getDashboardStats() async =>
      const NgoDashboardStatsEntity();
  @override
  Future<MyNgoProfileEntity> registerNgo({
    required String organizationName,
    required String description,
    required String location,
    required List<String> acceptedCategories,
    String? registrationNumber,
    String? organizationType,
    DateTime? establishedDate,
    String? addressText,
    String? city,
    String? state,
    String? pincode,
    String? website,
    String? contactPerson,
    String? contactEmail,
    String? contactPhone,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> rejectDonation(String donationId, {required String reason}) =>
      throw UnimplementedError();
  @override
  Future<MyNgoProfileEntity> updateMyNgo({
    String? organizationName,
    String? description,
    String? location,
    List<String>? acceptedCategories,
    String? organizationType,
    DateTime? establishedDate,
    String? addressText,
    String? city,
    String? state,
    String? pincode,
    String? website,
    String? contactPerson,
    String? contactEmail,
    String? contactPhone,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoDocumentEntity> uploadLogo({
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoDocumentEntity> uploadDocument({required String documentType, required String filePath, Uint8List? bytes, String? filename}) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> getDonationDetails(String donationId) =>
      throw UnimplementedError();
  @override
  Future<List<NgoDistributionDonationEntity>> getDistributions() async => const [];
  @override
  Future<NgoEvidenceFileEntity> uploadDistributionProof({
    required String donationId,
    required String filePath,
    Uint8List? bytes,
    String? filename,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoDistributionRecordEntity> recordDistribution({
    required String donationId,
    required String donationItemId,
    required int distributedQuantity,
    int? beneficiaryCount,
    String? beneficiarySummary,
    required DateTime distributionDate,
    String? remarks,
    bool markComplete = false,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoIncomingDonationEntity> completeDonation(
    String donationId, {
    String? remarks,
  }) =>
      throw UnimplementedError();
  @override
  Future<NgoReportsEntity> getReports() async =>
      const NgoReportsEntity(organizationName: 'Seva Vidya Foundation');
}

class _TestPickerRepo implements PickerRepository {
  bool pickedCalled = false;

  @override
  Future<PickerProfileEntity?> getMyProfile() async => const PickerProfileEntity(
        id: 'picker-1',
        fullName: 'Vikram Singh',
        mobile: '9876543210',
        addressLine: 'Sector 4',
        city: 'Jaipur',
        pincode: '302001',
        isAvailable: true,
        isActive: true,
        verificationStatus: NgoVerificationStatus.verified,
        isVerified: true,
        dashboard: PickerDashboardMetrics(newAssignments: 0),
      );

  @override
  Future<List<AvailablePickupDonationEntity>> getAvailableDonations() async => [
        AvailablePickupDonationEntity(
          donationId: 'don-open-1',
          donationCode: 'ARP-OPEN-001',
          status: DonationStatus.accepted,
          donorName: 'Aarav Donor',
          ngoName: 'Seva Vidya Foundation',
          pickupDate: DateTime(2026, 12, 15),
          pickupTimeSlot: '10:00 AM - 12:00 PM',
          pickupAddress: 'Jaipur, Rajasthan',
        ),
      ];

  @override
  Future<List<PickerAssignmentEntity>> getMyAssignments({String? status}) async =>
      const [];

  @override
  Future<PickerAssignmentEntity> pickDonation(
    String donationId, {
    String? notes,
  }) async {
    pickedCalled = true;
    return PickerAssignmentEntity(
      id: 'assign-1',
      donationId: donationId,
      donationCode: 'ARP-OPEN-001',
      status: AssignmentStatus.accepted,
      donationStatus: DonationStatus.pickerAssigned,
      donorName: 'Aarav Donor',
      ngoName: 'Seva Vidya Foundation',
      pickupDate: DateTime(2026, 12, 15),
      pickupTimeSlot: '10:00 AM - 12:00 PM',
    );
  }

  @override
  Future<PickerAssignmentEntity> arriveDelivery(String assignmentId) => throw UnimplementedError();
  @override
  Future<PickerAssignmentEntity> arrivePickup(String assignmentId) => throw UnimplementedError();
  @override
  Future<PickerAssignmentEntity> confirmAssignment(String assignmentId) => throw UnimplementedError();
  @override
  Future<PickerAssignmentEntity> confirmDelivery(String assignmentId, {String? notes}) => throw UnimplementedError();
  @override
  Future<PickerAssignmentEntity> confirmPickup(String assignmentId, {String? notes}) => throw UnimplementedError();
  @override
  Future<PickerAssignmentEntity> failPickup(String assignmentId, {required String reason}) => throw UnimplementedError();
  @override
  Future<PickerAssignmentEntity> getAssignmentDetails(String assignmentId) => throw UnimplementedError();
  @override
  Future<PickerProfileEntity> registerPicker({required String fullName, required String mobile, required String addressLine, required String city, required String pincode}) => throw UnimplementedError();
  @override
  Future<PickerAssignmentEntity> startTransit(String assignmentId, {String? notes}) => throw UnimplementedError();
  @override
  Future<PickerProfileEntity> updateAvailability(bool isAvailable) => throw UnimplementedError();
  @override
  Future<PickerProfileEntity> updateMyProfile({String? fullName, String? mobile, String? addressLine, String? city, String? pincode}) => throw UnimplementedError();
  @override
  Future<AssignmentEvidenceEntity> uploadDeliveryProof({required String assignmentId, required String filePath, Uint8List? bytes, String? filename}) => throw UnimplementedError();
  @override
  Future<PickerDocumentEntity> uploadDocument({required String documentType, required String filePath, Uint8List? bytes, String? filename}) => throw UnimplementedError();
  @override
  Future<AssignmentEvidenceEntity> uploadPickupProof({required String assignmentId, required String filePath, Uint8List? bytes, String? filename}) => throw UnimplementedError();
}

void main() {
  testWidgets('NgoPickersScreen renders verified pickers and Add Picker action',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(1280, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    final repo = _TestNgoRepo();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          ngoManagementRepositoryProvider.overrideWithValue(repo),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const NgoPickersScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Manage Collection Pickers'), findsOneWidget);
    expect(find.text('Vikram Singh'), findsOneWidget);
    expect(find.text('Add New Picker'), findsOneWidget);
  });

  testWidgets('PickerDashboardScreen shows Available Pickups to Pick on full screen',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(1280, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    final repo = _TestPickerRepo();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          pickerRepositoryProvider.overrideWithValue(repo),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const PickerDashboardScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Available Pickups to Pick'), findsOneWidget);
    expect(find.text('ARP-OPEN-001'), findsOneWidget);
    expect(find.text('Pick This Job'), findsOneWidget);
  });

  testWidgets('DonationDetailsScreen displays Picker Verification card and Live Timeline',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(1280, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    final liveRecord = DonationRecordEntity(
      id: 'don-track-1',
      donationCode: 'ARP-20261209-999',
      itemName: 'Winter Blankets',
      submittedAt: DateTime(2026, 12, 9),
      status: DonationStatus.pickerAssigned,
      ngoName: 'Seva Vidya Foundation',
      pickerName: 'Vikram Singh',
      assignedPicker: const AssignedPickerSummary(
        assignmentId: '12345678-aaaa-bbbb-cccc-123456789012',
        assignmentStatus: 'ASSIGNED',
        pickerId: 'picker-1',
        fullName: 'Vikram Singh',
        mobile: '9876543210',
        city: 'Jaipur',
        isVerified: true,
      ),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          donationDetailsProvider('don-track-1')
              .overrideWith((ref) async => liveRecord),
          donationTrackingProvider('don-track-1')
              .overrideWith((ref) async => null),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const DonationDetailsScreen(donationId: 'don-track-1'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Vikram Singh'), findsWidgets);
    expect(find.text('ARPIVA Verified'), findsOneWidget);
    expect(find.text('Verify Picker Identity'), findsOneWidget);
    expect(find.text('Live Donation Timeline'), findsOneWidget);
  });
}
