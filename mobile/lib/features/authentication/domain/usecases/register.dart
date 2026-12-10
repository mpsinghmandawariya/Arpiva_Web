import '../../../../shared/enums/user_role.dart';
import '../entities/user.dart';
import '../repositories/auth_repository.dart';

class RegisterUseCase {
  const RegisterUseCase(this._repository);

  final AuthRepository _repository;

  Future<AuthSessionEntity> call({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  }) {
    return _repository.register(
      fullName: fullName,
      email: email,
      password: password,
      mobile: mobile,
      role: role,
    );
  }
}
