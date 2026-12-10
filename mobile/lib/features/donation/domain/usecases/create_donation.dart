import '../entities/donation_draft.dart';
import '../repositories/donation_repository.dart';

class CreateDonationUseCase {
  const CreateDonationUseCase(this._repository);
  final DonationRepository _repository;

  Future<CreatedDonationEntity> call(DonationDraftState draft) {
    return _repository.createDonation(draft);
  }
}
