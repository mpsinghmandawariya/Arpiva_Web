import '../../../core/network/api_endpoints.dart';
import '../../../core/network/api_exceptions.dart';
import '../../../core/network/dio_client.dart';
import '../domain/entities/admin_entities.dart';

class AdminPanelRemoteDataSource {
  const AdminPanelRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<AdminDashboardEntity> getDashboard() async {
    try {
      final response =
          await _dioClient.get<Map<String, dynamic>>(ApiEndpoints.adminDashboard);
      final data = response.data ?? const {};
      final m = data['metrics'] as Map<String, dynamic>? ?? const {};
      final charts = data['charts'] as Map<String, dynamic>? ?? const {};

      List<AdminChartPoint> parseChart(
        String key,
        String labelKey,
        String valKey,
      ) {
        final raw = charts[key] as List<dynamic>? ?? const <dynamic>[];
        return raw
            .whereType<Map<String, dynamic>>()
            .map(
              (item) => AdminChartPoint(
                label: (item[labelKey] ?? '').toString(),
                value: (item[valKey] as num?)?.toInt() ?? 0,
              ),
            )
            .toList();
      }

      return AdminDashboardEntity(
        metrics: AdminDashboardMetrics(
          totalDonors: (m['totalDonors'] as num?)?.toInt() ?? 0,
          totalNgos: (m['totalNgos'] as num?)?.toInt() ?? 0,
          totalPickers: (m['totalPickers'] as num?)?.toInt() ?? 0,
          totalPhysicalDonations:
              (m['totalPhysicalDonations'] as num?)?.toInt() ?? 0,
          totalMoneyDonations: (m['totalMoneyDonations'] as num?)?.toInt() ?? 0,
          pendingNgoVerifications:
              (m['pendingNgoVerifications'] as num?)?.toInt() ?? 0,
          pendingPickerVerifications:
              (m['pendingPickerVerifications'] as num?)?.toInt() ?? 0,
          pendingAssignments: (m['pendingAssignments'] as num?)?.toInt() ?? 0,
          activePickups: (m['activePickups'] as num?)?.toInt() ?? 0,
          activeDeliveries: (m['activeDeliveries'] as num?)?.toInt() ?? 0,
          completedDonations: (m['completedDonations'] as num?)?.toInt() ?? 0,
          pendingComplaints: (m['pendingComplaints'] as num?)?.toInt() ?? 0,
          successfulPayments: (m['successfulPayments'] as num?)?.toInt() ?? 0,
          failedPayments: (m['failedPayments'] as num?)?.toInt() ?? 0,
        ),
        donationsByCategory:
            parseChart('donationsByCategory', 'label', 'count'),
        donationsByMonth: parseChart('donationsByMonth', 'month', 'count'),
        donationStatusDistribution:
            parseChart('donationStatusDistribution', 'status', 'count'),
        ngoActivity: parseChart('ngoActivity', 'name', 'donations'),
        pickerActivity: parseChart('pickerActivity', 'name', 'assignments'),
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<AdminUserEntity>> getUsers({
    String? search,
    String? role,
    String? status,
  }) async {
    try {
      final response = await _dioClient.get<Map<String, dynamic>>(
        ApiEndpoints.adminUsers,
        queryParameters: {
          if (search != null && search.trim().isNotEmpty)
            'search': search.trim(),
          if (role != null && role != 'ALL') 'role': role,
          if (status != null && status != 'ALL') 'status': status,
        },
      );
      final items =
          (response.data?['items'] as List<dynamic>? ?? const <dynamic>[])
              .whereType<Map<String, dynamic>>();
      return items
          .map(
            (u) => AdminUserEntity(
              id: (u['id'] ?? '').toString(),
              fullName: (u['fullName'] ?? '').toString(),
              email: (u['email'] ?? '').toString(),
              mobile: u['mobile'] as String?,
              role: (u['role'] ?? 'DONOR').toString(),
              active: (u['active'] as bool?) ?? true,
              suspensionReason: u['suspensionReason'] as String?,
              donationCount:
                  ((u['_count'] as Map<String, dynamic>?)?['donations'] as num?)
                          ?.toInt() ??
                      0,
            ),
          )
          .toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> updateUserStatus({
    required String userId,
    required bool active,
    required String reason,
  }) async {
    try {
      await _dioClient.patch<Map<String, dynamic>>(
        ApiEndpoints.adminUserStatus(userId),
        data: {'active': active, 'reason': reason.trim()},
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> requestNgoInfo({
    required String ngoId,
    required String reason,
  }) async {
    try {
      await _dioClient.post<Map<String, dynamic>>(
        ApiEndpoints.adminRequestNgoInfo(ngoId),
        data: {'reason': reason.trim()},
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> updateNgoStatus({
    required String ngoId,
    required bool isActive,
    required String reason,
  }) async {
    try {
      await _dioClient.patch<Map<String, dynamic>>(
        ApiEndpoints.adminNgoStatus(ngoId),
        data: {'isActive': isActive, 'reason': reason.trim()},
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> updatePickerStatus({
    required String pickerId,
    required bool isActive,
    required String reason,
  }) async {
    try {
      await _dioClient.patch<Map<String, dynamic>>(
        ApiEndpoints.adminPickerStatus(pickerId),
        data: {'isActive': isActive, 'reason': reason.trim()},
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<AdminDonationItemSummary>> getDonations({
    String? search,
    String? status,
  }) async {
    try {
      final response = await _dioClient.get<Map<String, dynamic>>(
        ApiEndpoints.adminDonations,
        queryParameters: {
          if (search != null && search.trim().isNotEmpty)
            'search': search.trim(),
          if (status != null && status != 'ALL') 'status': status,
        },
      );
      final items =
          (response.data?['items'] as List<dynamic>? ?? const <dynamic>[])
              .whereType<Map<String, dynamic>>();
      return items.map((d) {
        final donor = d['donor'] as Map<String, dynamic>? ?? const {};
        final ngo = d['ngo'] as Map<String, dynamic>? ?? const {};
        final donItems = (d['items'] as List<dynamic>? ?? const <dynamic>[])
            .whereType<Map<String, dynamic>>()
            .map((i) => '${i['itemName']} (${i['quantity']} ${i['unit']})')
            .join(', ');
        return AdminDonationItemSummary(
          id: (d['id'] ?? '').toString(),
          donationCode: (d['donationCode'] ?? '').toString(),
          donorName: (donor['fullName'] ?? 'Donor').toString(),
          ngoName: (ngo['organizationName'] ?? 'NGO').toString(),
          status: (d['status'] ?? 'PENDING').toString(),
          itemSummary: donItems,
          createdAt: DateTime.tryParse((d['createdAt'] ?? '').toString()) ??
              DateTime.now(),
        );
      }).toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<AdminPlaceholderEntity> getPlaceholder(String path) async {
    try {
      final response = await _dioClient.get<Map<String, dynamic>>(path);
      final data = response.data ?? const {};
      return AdminPlaceholderEntity(
        implemented: (data['implemented'] as bool?) ?? false,
        message: (data['message'] ?? '').toString(),
        total: (data['total'] as num?)?.toInt() ?? 0,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<AdminComplaintEntity>> getComplaints({String? status}) async {
    try {
      final response = await _dioClient.get<Map<String, dynamic>>(
        ApiEndpoints.adminComplaints,
        queryParameters: {
          if (status != null && status != 'ALL') 'status': status,
        },
      );
      final items =
          (response.data?['items'] as List<dynamic>? ?? const <dynamic>[])
              .whereType<Map<String, dynamic>>();
      return items.map((c) {
        final user = c['user'] as Map<String, dynamic>? ?? const {};
        return AdminComplaintEntity(
          id: (c['id'] ?? '').toString(),
          complaintCode: (c['complaintCode'] ?? '').toString(),
          category: (c['category'] ?? '').toString(),
          subject: (c['subject'] ?? '').toString(),
          description: (c['description'] ?? '').toString(),
          status: (c['status'] ?? 'OPEN').toString(),
          filedByName: (user['fullName'] ?? 'User').toString(),
          internalNotes: c['internalNotes'] as String?,
          resolutionNotes: c['resolutionNotes'] as String?,
          createdAt: DateTime.tryParse((c['createdAt'] ?? '').toString()) ??
              DateTime.now(),
        );
      }).toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> updateComplaint({
    required String complaintId,
    String? status,
    String? internalNotes,
    String? resolutionNotes,
  }) async {
    try {
      await _dioClient.patch<Map<String, dynamic>>(
        ApiEndpoints.adminUpdateComplaint(complaintId),
        data: {
          if (status != null) 'status': status,
          if (internalNotes != null) 'internalNotes': internalNotes,
          if (resolutionNotes != null) 'resolutionNotes': resolutionNotes,
        },
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<AdminCategoryEntity>> getCategories() async {
    try {
      final response =
          await _dioClient.get<dynamic>(ApiEndpoints.adminCategories);
      final list = response.data is List
          ? response.data as List<dynamic>
          : const <dynamic>[];
      return list.whereType<Map<String, dynamic>>().map((c) {
        final counts = c['_count'] as Map<String, dynamic>? ?? const {};
        final totalRefs = ((counts['donationItems'] as num?)?.toInt() ?? 0) +
            ((counts['ngoRequirementItems'] as num?)?.toInt() ?? 0);
        return AdminCategoryEntity(
          id: (c['id'] ?? '').toString(),
          categoryName: (c['categoryName'] ?? '').toString(),
          description: c['description'] as String?,
          isActive: (c['isActive'] as bool?) ?? true,
          referencedCount: totalRefs,
        );
      }).toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> createCategory({
    required String categoryName,
    String? description,
  }) async {
    try {
      await _dioClient.post<Map<String, dynamic>>(
        ApiEndpoints.adminCategories,
        data: {
          'categoryName': categoryName.trim(),
          if (description != null && description.trim().isNotEmpty)
            'description': description.trim(),
        },
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> updateCategory({
    required String id,
    String? categoryName,
    String? description,
    bool? isActive,
  }) async {
    try {
      await _dioClient.patch<Map<String, dynamic>>(
        ApiEndpoints.adminCategoryById(id),
        data: {
          if (categoryName != null) 'categoryName': categoryName.trim(),
          if (description != null) 'description': description.trim(),
          if (isActive != null) 'isActive': isActive,
        },
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<void> deleteCategory(String id) async {
    try {
      await _dioClient.raw.delete<Map<String, dynamic>>(
        ApiEndpoints.adminCategoryById(id),
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<AdminReportResultEntity> getReport({
    required String type,
    String? search,
  }) async {
    try {
      final response = await _dioClient.get<Map<String, dynamic>>(
        ApiEndpoints.adminReports,
        queryParameters: {
          'type': type,
          if (search != null && search.trim().isNotEmpty)
            'search': search.trim(),
        },
      );
      final data = response.data ?? const {};
      return AdminReportResultEntity(
        type: (data['type'] ?? type).toString(),
        implemented: (data['implemented'] as bool?) ?? true,
        total: (data['total'] as num?)?.toInt() ?? 0,
        message: data['message'] as String?,
        rows: (data['rows'] as List<dynamic>? ?? const <dynamic>[])
            .whereType<Map<String, dynamic>>()
            .toList(),
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<String> exportReportCsv({
    required String type,
    String? search,
  }) async {
    try {
      final response = await _dioClient.get<String>(
        ApiEndpoints.adminReports,
        queryParameters: {
          'type': type,
          'format': 'csv',
          if (search != null && search.trim().isNotEmpty)
            'search': search.trim(),
        },
      );
      return response.data ?? '';
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<List<AdminAuditLogEntity>> getAuditLogs({String? entityType}) async {
    try {
      final response = await _dioClient.get<Map<String, dynamic>>(
        ApiEndpoints.adminAuditLogs,
        queryParameters: {
          if (entityType != null && entityType != 'ALL')
            'entityType': entityType,
        },
      );
      final items =
          (response.data?['items'] as List<dynamic>? ?? const <dynamic>[])
              .whereType<Map<String, dynamic>>();
      return items.map((l) {
        final actor = l['actor'] as Map<String, dynamic>? ?? const {};
        return AdminAuditLogEntity(
          id: (l['id'] ?? '').toString(),
          action: (l['action'] ?? '').toString(),
          entityType: (l['entityType'] ?? '').toString(),
          entityId: (l['entityId'] ?? '').toString(),
          actorName: (actor['fullName'] ?? 'Admin').toString(),
          details: l['details'] as String?,
          createdAt: DateTime.tryParse((l['createdAt'] ?? '').toString()) ??
              DateTime.now(),
        );
      }).toList();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<AdminSystemSettingsEntity> getSettings() async {
    try {
      final response =
          await _dioClient.get<Map<String, dynamic>>(ApiEndpoints.adminSettings);
      final d = response.data ?? const {};
      return AdminSystemSettingsEntity(
        allowedUploadTypes:
            (d['allowedUploadTypes'] as List<dynamic>? ?? const <dynamic>[])
                .map((e) => e.toString())
                .toList(),
        maxUploadSizeMb: (d['maxUploadSizeMb'] as num?)?.toInt() ?? 5,
        minMoneyDonationInr: (d['minMoneyDonationInr'] as num?)?.toInt() ?? 1,
        maxMoneyDonationInr:
            (d['maxMoneyDonationInr'] as num?)?.toInt() ?? 100000,
        maintenanceMode: (d['maintenanceMode'] as bool?) ?? false,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  Future<AdminSystemSettingsEntity> updateSettings({
    int? maxUploadSizeMb,
    int? minMoneyDonationInr,
    int? maxMoneyDonationInr,
    bool? maintenanceMode,
  }) async {
    try {
      final response = await _dioClient.patch<Map<String, dynamic>>(
        ApiEndpoints.adminSettings,
        data: {
          if (maxUploadSizeMb != null) 'maxUploadSizeMb': maxUploadSizeMb,
          if (minMoneyDonationInr != null)
            'minMoneyDonationInr': minMoneyDonationInr,
          if (maxMoneyDonationInr != null)
            'maxMoneyDonationInr': maxMoneyDonationInr,
          if (maintenanceMode != null) 'maintenanceMode': maintenanceMode,
        },
      );
      final d = response.data ?? const {};
      return AdminSystemSettingsEntity(
        allowedUploadTypes:
            (d['allowedUploadTypes'] as List<dynamic>? ?? const <dynamic>[])
                .map((e) => e.toString())
                .toList(),
        maxUploadSizeMb: (d['maxUploadSizeMb'] as num?)?.toInt() ?? 5,
        minMoneyDonationInr: (d['minMoneyDonationInr'] as num?)?.toInt() ?? 1,
        maxMoneyDonationInr:
            (d['maxMoneyDonationInr'] as num?)?.toInt() ?? 100000,
        maintenanceMode: (d['maintenanceMode'] as bool?) ?? false,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }
}
