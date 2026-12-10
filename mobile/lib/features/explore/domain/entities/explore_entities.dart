import '../../../ngo_discovery/domain/entities/ngo_entity.dart';

class CategoryEntity {
  const CategoryEntity({
    required this.id,
    required this.name,
    required this.description,
    this.isActive = true,
  });

  final String id;
  final String name;
  final String description;
  final bool isActive;
}

class ExploreOpportunityEntity {
  const ExploreOpportunityEntity({
    required this.id,
    required this.title,
    required this.description,
    required this.category,
    required this.ngoId,
    required this.ngoName,
    required this.isNgoVerified,
    this.quantityLabel,
    this.imageUrl,
    this.isDevelopmentFixture = false,
  });

  final String id;
  final String title;
  final String description;
  final String category;
  final String ngoId;
  final String ngoName;
  final bool isNgoVerified;
  final String? quantityLabel;
  final String? imageUrl;
  final bool isDevelopmentFixture;
}

class ExploreFeedResult {
  const ExploreFeedResult({
    required this.categories,
    required this.ngos,
    required this.opportunities,
    required this.isDevelopmentFixture,
    this.backendNotice,
  });

  final List<CategoryEntity> categories;
  final List<NgoEntity> ngos;
  final List<ExploreOpportunityEntity> opportunities;
  final bool isDevelopmentFixture;
  final String? backendNotice;
}
