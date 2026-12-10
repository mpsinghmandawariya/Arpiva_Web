import '../../domain/entities/ngo_entity.dart';

class NgoRequirementModel extends NgoRequirementEntity {
  const NgoRequirementModel({
    required super.id,
    required super.title,
    required super.category,
    required super.requiredQuantity,
    required super.receivedQuantity,
    required super.unit,
  });

  factory NgoRequirementModel.fromJson(Map<String, dynamic> json) {
    return NgoRequirementModel(
      id: (json['id'] as String?) ?? '',
      title: (json['title'] as String?) ?? (json['itemName'] as String?) ?? '',
      category: (json['category'] as String?) ?? 'Essentials',
      requiredQuantity: (json['requiredQuantity'] as num?)?.toInt() ?? 0,
      receivedQuantity: (json['receivedQuantity'] as num?)?.toInt() ?? 0,
      unit: (json['unit'] as String?) ?? 'items',
    );
  }
}

class NgoModel extends NgoEntity {
  const NgoModel({
    required super.id,
    required super.name,
    required super.description,
    required super.location,
    required super.isVerified,
    required super.acceptedCategories,
    super.imageUrl,
    super.address,
    super.contactEmail,
    super.contactPhone,
    super.upiId,
    super.upiMerchantName,
    super.requirements,
  });

  factory NgoModel.fromJson(Map<String, dynamic> json) {
    final categoriesRaw = json['acceptedCategories'];
    final categories = categoriesRaw is List
        ? categoriesRaw.map((e) => e.toString()).toList()
        : const <String>[];

    final reqRaw = json['requirements'];
    final requirements = reqRaw is List
        ? reqRaw
            .whereType<Map<String, dynamic>>()
            .map(NgoRequirementModel.fromJson)
            .toList()
        : const <NgoRequirementEntity>[];

    final verificationStatus = json['verificationStatus'] as String?;
    final explicitVerified = json['isVerified'] == true ||
        verificationStatus?.toUpperCase() == 'VERIFIED';

    return NgoModel(
      id: (json['id'] as String?) ?? '',
      name: (json['organizationName'] as String?) ??
          (json['name'] as String?) ??
          '',
      description: (json['description'] as String?) ?? '',
      location: (json['location'] as String?) ?? (json['city'] as String?) ?? '',
      isVerified: explicitVerified,
      acceptedCategories: categories,
      imageUrl: json['imageUrl'] as String?,
      address: json['address'] as String?,
      contactEmail: json['contactEmail'] as String?,
      contactPhone: json['contactPhone'] as String?,
      upiId: json['upiId'] as String?,
      upiMerchantName: json['upiMerchantName'] as String?,
      requirements: requirements,
    );
  }
}
