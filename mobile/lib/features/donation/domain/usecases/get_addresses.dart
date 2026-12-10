import '../entities/donation_draft.dart';
import '../repositories/donation_repository.dart';

class GetAddressesUseCase {
  const GetAddressesUseCase(this._repository);
  final DonationRepository _repository;
  Future<List<SavedAddressEntity>> call() => _repository.getAddresses();
}
