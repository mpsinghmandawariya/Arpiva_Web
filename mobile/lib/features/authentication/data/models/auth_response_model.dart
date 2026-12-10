import '../../../../../shared/enums/user_role.dart';
import '../../domain/entities/user.dart';

class UserProfileModel extends UserProfileEntity {
  const UserProfileModel({
    super.id,
    super.profileImage,
    super.city,
    super.village,
    super.pincode,
    super.bloodGroup,
    super.language,
    super.about,
  });

  factory UserProfileModel.fromJson(Map<String, dynamic> json) {
    return UserProfileModel(
      id: json['id'] as String?,
      profileImage: json['profileImage'] as String?,
      city: json['city'] as String?,
      village: json['village'] as String?,
      pincode: json['pincode'] as String?,
      bloodGroup: json['bloodGroup'] as String?,
      language: (json['language'] as String?) ?? 'English',
      about: json['about'] as String?,
    );
  }
}

class UserModel extends UserEntity {
  const UserModel({
    required super.id,
    required super.fullName,
    required super.email,
    required super.role,
    required super.active,
    required super.emailVerified,
    super.mobile,
    super.profile,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final profileJson = json['profile'];
    return UserModel(
      id: (json['id'] as String?) ?? '',
      fullName: (json['fullName'] as String?) ?? '',
      email: (json['email'] as String?) ?? '',
      mobile: json['mobile'] as String?,
      role: UserRole.fromApi(json['role'] as String?),
      active: (json['active'] as bool?) ?? true,
      emailVerified: (json['emailVerified'] as bool?) ?? false,
      profile: profileJson is Map<String, dynamic>
          ? UserProfileModel.fromJson(profileJson)
          : null,
    );
  }
}

class AuthResponseModel extends AuthSessionEntity {
  const AuthResponseModel({
    required super.user,
    required super.accessToken,
    required super.refreshToken,
  });

  factory AuthResponseModel.fromJson(Map<String, dynamic> json) {
    final userMap = json['user'] as Map<String, dynamic>? ?? const <String, dynamic>{};
    return AuthResponseModel(
      user: UserModel.fromJson(userMap),
      accessToken: (json['accessToken'] as String?) ?? '',
      refreshToken: (json['refreshToken'] as String?) ?? '',
    );
  }
}

class ForgotPasswordResponseModel extends ForgotPasswordResultEntity {
  const ForgotPasswordResponseModel({
    required super.message,
    required super.externalDeliveryConfigured,
    super.note,
    super.devOnlyResetToken,
  });

  factory ForgotPasswordResponseModel.fromJson(Map<String, dynamic> json) {
    return ForgotPasswordResponseModel(
      message: (json['message'] as String?) ?? '',
      externalDeliveryConfigured:
          (json['externalDeliveryConfigured'] as bool?) ?? false,
      note: json['note'] as String?,
      devOnlyResetToken: json['devOnlyResetToken'] as String?,
    );
  }
}
