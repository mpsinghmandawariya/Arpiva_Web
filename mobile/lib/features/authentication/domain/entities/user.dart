import '../../../../shared/enums/user_role.dart';

class UserProfileEntity {
  const UserProfileEntity({
    this.id,
    this.profileImage,
    this.city,
    this.village,
    this.pincode,
    this.bloodGroup,
    this.language = 'English',
    this.about,
  });

  final String? id;
  final String? profileImage;
  final String? city;
  final String? village;
  final String? pincode;
  final String? bloodGroup;
  final String language;
  final String? about;
}

class UserEntity {
  const UserEntity({
    required this.id,
    required this.fullName,
    required this.email,
    required this.role,
    required this.active,
    required this.emailVerified,
    this.mobile,
    this.profile,
  });

  final String id;
  final String fullName;
  final String email;
  final String? mobile;
  final UserRole role;
  final bool active;
  final bool emailVerified;
  final UserProfileEntity? profile;
}

class AuthSessionEntity {
  const AuthSessionEntity({
    required this.user,
    required this.accessToken,
    required this.refreshToken,
  });

  final UserEntity user;
  final String accessToken;
  final String refreshToken;
}

class ForgotPasswordResultEntity {
  const ForgotPasswordResultEntity({
    required this.message,
    required this.externalDeliveryConfigured,
    this.note,
    this.devOnlyResetToken,
  });

  final String message;
  final bool externalDeliveryConfigured;
  final String? note;
  final String? devOnlyResetToken;
}
