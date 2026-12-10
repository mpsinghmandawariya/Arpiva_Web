import '../../../../shared/enums/user_role.dart';
import '../entities/user.dart';

abstract class AuthRepository {
  Future<AuthSessionEntity> login({
    required String identifier,
    required String password,
  });

  Future<AuthSessionEntity> register({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  });

  Future<UserEntity?> restoreSession();

  Future<UserEntity> getCurrentUser();

  Future<UserEntity> updateProfile({
    String? fullName,
    String? mobile,
    String? city,
    String? village,
    String? pincode,
    String? bloodGroup,
    String? language,
    String? about,
  });

  Future<ForgotPasswordResultEntity> requestPasswordReset({
    required String identifier,
  });

  Future<void> resetPassword({
    required String token,
    required String newPassword,
  });

  Future<void> logout();
}
