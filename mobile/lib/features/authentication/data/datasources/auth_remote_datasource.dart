import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../shared/enums/user_role.dart';
import '../models/auth_response_model.dart';

class AuthRemoteDataSource {
  const AuthRemoteDataSource(this._dioClient);

  final DioClient _dioClient;

  Future<AuthResponseModel> login({
    required String identifier,
    required String password,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.login,
      data: {
        'identifier': identifier.trim(),
        'password': password,
      },
    );
    return AuthResponseModel.fromJson(response.data ?? const {});
  }

  Future<AuthResponseModel> register({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  }) async {
    final safeRole = role == UserRole.admin ? UserRole.donor : role;
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.register,
      data: {
        'fullName': fullName.trim(),
        'email': email.trim(),
        if (mobile != null && mobile.trim().isNotEmpty) 'mobile': mobile.trim(),
        'password': password,
        'role': safeRole.apiValue,
      },
    );
    return AuthResponseModel.fromJson(response.data ?? const {});
  }

  Future<UserModel> getMe() async {
    final response = await _dioClient.get<Map<String, dynamic>>(
      ApiEndpoints.authMe,
    );
    return UserModel.fromJson(response.data ?? const {});
  }

  Future<UserModel> updateProfile({
    String? fullName,
    String? mobile,
    String? city,
    String? village,
    String? pincode,
    String? bloodGroup,
    String? language,
    String? about,
  }) async {
    final response = await _dioClient.patch<Map<String, dynamic>>(
      ApiEndpoints.currentUser,
      data: {
        if (fullName != null) 'fullName': fullName.trim(),
        if (mobile != null && mobile.trim().isNotEmpty) 'mobile': mobile.trim(),
        if (city != null) 'city': city.trim(),
        if (village != null) 'village': village.trim(),
        if (pincode != null && pincode.trim().isNotEmpty)
          'pincode': pincode.trim(),
        if (bloodGroup != null) 'bloodGroup': bloodGroup.trim(),
        if (language != null) 'language': language.trim(),
        if (about != null) 'about': about.trim(),
      },
    );
    return UserModel.fromJson(response.data ?? const {});
  }

  Future<ForgotPasswordResponseModel> requestPasswordReset({
    required String identifier,
  }) async {
    final response = await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.forgotPassword,
      data: {'identifier': identifier.trim()},
    );
    return ForgotPasswordResponseModel.fromJson(response.data ?? const {});
  }

  Future<void> resetPassword({
    required String token,
    required String newPassword,
  }) async {
    await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.resetPassword,
      data: {
        'token': token.trim(),
        'newPassword': newPassword,
      },
    );
  }

  Future<void> logout({String? refreshToken}) async {
    await _dioClient.post<Map<String, dynamic>>(
      ApiEndpoints.logout,
      data: {
        if (refreshToken != null && refreshToken.isNotEmpty)
          'refreshToken': refreshToken,
      },
    );
  }
}
