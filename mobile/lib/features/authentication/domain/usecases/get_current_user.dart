import '../entities/user.dart';
import '../repositories/auth_repository.dart';

class GetCurrentUserUseCase {
  const GetCurrentUserUseCase(this._repository);

  final AuthRepository _repository;

  Future<UserEntity> call() => _repository.getCurrentUser();

  Future<UserEntity?> restoreSession() => _repository.restoreSession();
}
