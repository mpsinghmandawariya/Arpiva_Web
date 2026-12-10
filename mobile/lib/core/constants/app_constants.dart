/// Application-wide non-network constants and donation categories for ARPIVA.
abstract final class AppConstants {
  static const String appName = 'ARPIVA';
  static const String appTagline = 'Give with care. Make a difference.';

  static const int defaultPageSize = 20;
  static const int maxUploadFileSizeBytes = 5 * 1024 * 1024; // 5 MB

  static const List<String> donationCategories = [
    'All',
    'Clothes',
    'Food',
    'Books',
    'Stationery',
    'Toys',
    'Daily-use essentials',
    'Household items',
    'Educational materials',
  ];
}
