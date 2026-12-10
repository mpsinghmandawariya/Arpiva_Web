import '../../../ngo_discovery/data/fixtures/ngo_dev_fixtures.dart';
import '../../domain/entities/explore_entities.dart';

/// Isolated development-only preview fixtures for Explore UI testing while
/// `/api/v1/categories` and `/api/v1/ngos` backend modules await Phases 4–5.
abstract final class ExploreDevFixtures {
  static const List<CategoryEntity> categories = [
    CategoryEntity(
      id: 'cat-1',
      name: 'Clothes',
      description: 'Clean wearable garments & seasonal wear',
    ),
    CategoryEntity(
      id: 'cat-2',
      name: 'Food',
      description: 'Sealed dry rations & non-perishable staples',
    ),
    CategoryEntity(
      id: 'cat-3',
      name: 'Books',
      description: 'Textbooks, storybooks, and reference guides',
    ),
    CategoryEntity(
      id: 'cat-4',
      name: 'Stationery',
      description: 'Notebooks, pens, geometry & art supplies',
    ),
    CategoryEntity(
      id: 'cat-5',
      name: 'Toys',
      description: 'Safe, clean toys & learning games for children',
    ),
    CategoryEntity(
      id: 'cat-6',
      name: 'Daily-use essentials',
      description: 'Hygiene kits, soaps, and everyday necessities',
    ),
    CategoryEntity(
      id: 'cat-7',
      name: 'Household items',
      description: 'Utensils, blankets, and home basics',
    ),
    CategoryEntity(
      id: 'cat-8',
      name: 'Educational materials',
      description: 'Backpacks, study kits, and classroom supplies',
    ),
  ];

  static final List<ExploreOpportunityEntity> opportunities = [
    ExploreOpportunityEntity(
      id: 'opp-1',
      title: 'Ruled School Notebooks',
      description:
          'Needed for primary school students attending evening learning centers.',
      category: 'Stationery',
      ngoId: NgoDevFixtures.sampleNgos[0].id,
      ngoName: NgoDevFixtures.sampleNgos[0].name,
      isNgoVerified: NgoDevFixtures.sampleNgos[0].isVerified,
      quantityLabel: '60 notebooks needed',
      isDevelopmentFixture: true,
    ),
    ExploreOpportunityEntity(
      id: 'opp-2',
      title: 'Dry Ration Kits',
      description:
          'Rice, lentils, and cooking oil packs for elderly care home residents.',
      category: 'Food',
      ngoId: NgoDevFixtures.sampleNgos[1].id,
      ngoName: NgoDevFixtures.sampleNgos[1].name,
      isNgoVerified: NgoDevFixtures.sampleNgos[1].isVerified,
      quantityLabel: '20 kits needed',
      isDevelopmentFixture: true,
    ),
    ExploreOpportunityEntity(
      id: 'opp-3',
      title: 'Winter Sweaters (Age 6–12)',
      description:
          'Warm sweaters in good condition for rural school children.',
      category: 'Clothes',
      ngoId: NgoDevFixtures.sampleNgos[0].id,
      ngoName: NgoDevFixtures.sampleNgos[0].name,
      isNgoVerified: NgoDevFixtures.sampleNgos[0].isVerified,
      quantityLabel: '30 pieces needed',
      isDevelopmentFixture: true,
    ),
  ];
}
