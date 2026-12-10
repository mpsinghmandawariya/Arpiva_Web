import '../entities/donation_draft.dart';
import '../repositories/donation_repository.dart';

class CreateAddressUseCase {
  const CreateAddressUseCase(this._repository);
  final DonationRepository _repository;

  Future<SavedAddressEntity> call({
    required String addressLine,
    String? landmark,
    required String city,
    required String state,
    required String pincode,
    String? contactNumber,
    bool isDefault = false,
  }) {
    return _repository.createAddress(
      addressLine: addressLine,
      landmark: landmark,
      city: city,
      state: state,
      pincode: pincode,
      contactNumber: contactNumber,
      isDefault: isDefault,
    );
  }
}
