class NgoRequirementEntity {
  const NgoRequirementEntity({
    required this.id,
    required this.title,
    required this.category,
    required this.requiredQuantity,
    required this.receivedQuantity,
    required this.unit,
  });

  final String id;
  final String title;
  final String category;
  final int requiredQuantity;
  final int receivedQuantity;
  final String unit;

  int get remainingQuantity =>
      (requiredQuantity - receivedQuantity).clamp(0, requiredQuantity);
}

class NgoEntity {
  const NgoEntity({
    required this.id,
    required this.name,
    required this.description,
    required this.location,
    required this.isVerified,
    required this.acceptedCategories,
    this.imageUrl,
    this.address,
    this.contactEmail,
    this.contactPhone,
    this.upiId,
    this.upiMerchantName,
    this.requirements = const [],
    this.isDevelopmentFixture = false,
  });

  final String id;
  final String name;
  final String description;
  final String location;
  final bool isVerified;
  final List<String> acceptedCategories;
  final String? imageUrl;
  final String? address;
  final String? contactEmail;
  final String? contactPhone;
  final String? upiId;
  final String? upiMerchantName;
  final List<NgoRequirementEntity> requirements;
  final bool isDevelopmentFixture;
}

class NgoDiscoveryResult {
  const NgoDiscoveryResult({
    required this.ngos,
    required this.isDevelopmentFixture,
    this.backendNotice,
  });

  final List<NgoEntity> ngos;
  final bool isDevelopmentFixture;
  final String? backendNotice;
}
