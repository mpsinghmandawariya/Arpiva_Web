import '../entities/donation_record_entity.dart';
import '../repositories/history_repository.dart';

class GetDonationHistoryUseCase {
  const GetDonationHistoryUseCase(this._repository);

  final HistoryRepository _repository;

  Future<List<DonationRecordEntity>> call() => _repository.getDonations();
}
