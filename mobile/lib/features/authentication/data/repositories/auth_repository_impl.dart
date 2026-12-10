import '../../../../core/network/api_exceptions.dart';
import '../../../../core/storage/token_storage.dart';
import '../../../../shared/enums/user_role.dart';
import '../../domain/entities/user.dart';
import '../../domain/repositories/auth_repository.dart';
import '../datasources/auth_remote_datasource.dart';

class AuthRepositoryImpl implements AuthRepository {
  const AuthRepositoryImpl({
    required AuthRemoteDataSource remoteDataSource,
    required TokenStorage tokenStorage,
  })  : _remoteDataSource = remoteDataSource,
        _tokenStorage = tokenStorage;

  final AuthRemoteDataSource _remoteDataSource;
  final TokenStorage _tokenStorage;

  @override
  Future<AuthSessionEntity> login({
    required String identifier,
    required String password,
  }) async {
    try {
      final session = await _remoteDataSource.login(
        identifier: identifier,
        password: password,
      );
      await _tokenStorage.saveTokens(
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      );
      return session;
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<AuthSessionEntity> register({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  }) async {
    try {
      final session = await _remoteDataSource.register(
        fullName: fullName,
        email: email,
        password: password,
        mobile: mobile,
        role: role,
      );
      await _tokenStorage.saveTokens(
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      );
      return session;
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<UserEntity?> restoreSession() async {
    final accessToken = await _tokenStorage.readAccessToken();
    final refreshToken = await _tokenStorage.readRefreshToken();
    if ((accessToken == null || accessToken.isEmpty) &&
        (refreshToken == null || refreshToken.isEmpty)) {
      return null;
    }

    try {
      return await _remoteDataSource.getMe();
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        await _tokenStorage.clearTokens();
        return null;
      }
      throw e.toFailure();
    }
  }

  @override
  Future<UserEntity> getCurrentUser() async {
    try {
      return await _remoteDataSource.getMe();
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<UserEntity> updateProfile({
    String? fullName,
    String? mobile,
    String? city,
    String? village,
    String? pincode,
    String? bloodGroup,
    String? language,
    String? about,
  }) async {
    try {
      return await _remoteDataSource.updateProfile(
        fullName: fullName,
        mobile: mobile,
        city: city,
        village: village,
        pincode: pincode,
        bloodGroup: bloodGroup,
        language: language,
        about: about,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<ForgotPasswordResultEntity> requestPasswordReset({
    required String identifier,
  }) async {
    try {
      return await _remoteDataSource.requestPasswordReset(
        identifier: identifier,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<void> resetPassword({
    required String token,
    required String newPassword,
  }) async {
    try {
      await _remoteDataSource.resetPassword(
        token: token,
        newPassword: newPassword,
      );
    } on ApiException catch (e) {
      throw e.toFailure();
    }
  }

  @override
  Future<void> logout() async {
    try {
      final refreshToken = await _tokenStorage.readRefreshToken();
      await _remoteDataSource.logout(refreshToken: refreshToken);
    } catch (_) {
      // Clear local session even if server logout request cannot reach the network.
    } finally {
      await _tokenStorage.clearTokens();
    }
  }
}
