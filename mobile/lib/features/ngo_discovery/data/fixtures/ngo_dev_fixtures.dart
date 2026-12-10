import '../../domain/entities/ngo_entity.dart';

/// Isolated development-only UI preview fixtures used only when explicitly requested
/// because backend `/api/v1/ngos` endpoints are scheduled for Phase 5.
abstract final class NgoDevFixtures {
  static const List<NgoEntity> sampleNgos = [
    NgoEntity(
      id: 'fixture-ngo-1',
      name: 'Seva Vidya Foundation',
      description:
          'Supports school-going children in rural communities with notebooks, textbooks, and uniforms.',
      location: 'Jaipur, Rajasthan',
      address: '42 Vidya Marg, Bapu Nagar, Jaipur 302015',
      contactEmail: 'contact@sevavidya.org.example',
      contactPhone: '+91 98290 00001',
      isVerified: true,
      acceptedCategories: ['Books', 'Stationery', 'Educational materials', 'Clothes'],
      requirements: [
        NgoRequirementEntity(
          id: 'req-1',
          title: 'Ruled School Notebooks',
          category: 'Stationery',
          requiredQuantity: 100,
          receivedQuantity: 40,
          unit: 'notebooks',
        ),
        NgoRequirementEntity(
          id: 'req-2',
          title: 'Winter Sweaters (Age 6–12)',
          category: 'Clothes',
          requiredQuantity: 50,
          receivedQuantity: 20,
          unit: 'pieces',
        ),
      ],
      isDevelopmentFixture: true,
    ),
    NgoEntity(
      id: 'fixture-ngo-2',
      name: 'Asha Annapurna Trust',
      description:
          'Collects non-perishable food staples and household essentials for elderly care homes.',
      location: 'Udaipur, Rajasthan',
      address: '18 Lake View Road, Udaipur 313001',
      contactEmail: 'care@ashaannapurna.org.example',
      contactPhone: '+91 98290 00002',
      isVerified: true,
      acceptedCategories: ['Food', 'Daily-use essentials', 'Household items'],
      requirements: [
        NgoRequirementEntity(
          id: 'req-3',
          title: 'Dry Ration Kits',
          category: 'Food',
          requiredQuantity: 30,
          receivedQuantity: 10,
          unit: 'kits',
        ),
      ],
      isDevelopmentFixture: true,
    ),
    NgoEntity(
      id: 'fixture-ngo-3',
      name: 'Navoday Community Collective',
      description:
          'Newly registered neighborhood initiative currently awaiting platform verification.',
      location: 'Jodhpur, Rajasthan',
      isVerified: false,
      acceptedCategories: ['Toys', 'Clothes', 'Books'],
      requirements: [],
      isDevelopmentFixture: true,
    ),
  ];
}
