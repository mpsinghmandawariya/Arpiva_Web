import '../entities/donation_record_entity.dart';

abstract class HistoryRepository {
  Future<List<DonationRecordEntity>> getDonations();
  Future<DonationRecordEntity> getDonationDetails(String id);
}
