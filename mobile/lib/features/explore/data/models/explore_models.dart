import '../../domain/entities/explore_entities.dart';

class CategoryModel extends CategoryEntity {
  const CategoryModel({
    required super.id,
    required super.name,
    required super.description,
    super.isActive,
  });

  factory CategoryModel.fromJson(Map<String, dynamic> json) {
    return CategoryModel(
      id: (json['id'] as String?) ?? '',
      name: (json['categoryName'] as String?) ??
          (json['name'] as String?) ??
          '',
      description: (json['description'] as String?) ?? '',
      isActive: (json['isActive'] as bool?) ?? true,
    );
  }
}
