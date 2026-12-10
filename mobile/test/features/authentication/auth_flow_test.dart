import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:arpiva/core/network/dio_client.dart';
import 'package:arpiva/core/storage/token_storage.dart';
import 'package:arpiva/core/theme/app_theme.dart';
import 'package:arpiva/features/authentication/domain/entities/user.dart';
import 'package:arpiva/features/authentication/domain/repositories/auth_repository.dart';
import 'package:arpiva/features/authentication/presentation/providers/auth_provider.dart';
import 'package:arpiva/features/authentication/presentation/screens/login_screen.dart';
import 'package:arpiva/features/authentication/presentation/screens/register_screen.dart';
import 'package:arpiva/shared/enums/user_role.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _InMemoryTokenStorage implements TokenStorage {
  String? accessToken;
  String? refreshToken;

  @override
  Future<void> clearTokens() async {
    accessToken = null;
    refreshToken = null;
  }

  @override
  Future<String?> readAccessToken() async => accessToken;

  @override
  Future<String?> readRefreshToken() async => refreshToken;

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }
}

class _FakeAuthRepository implements AuthRepository {
  UserEntity? currentUser;
  bool failNextLogin = false;

  @override
  Future<UserEntity> getCurrentUser() async => currentUser!;

  @override
  Future<AuthSessionEntity> login({
    required String identifier,
    required String password,
  }) async {
    if (failNextLogin) {
      throw Exception('Invalid credentials.');
    }
    currentUser = UserEntity(
      id: 'u1',
      fullName: 'Asha Donor',
      email: 'asha@example.com',
      role: UserRole.donor,
      active: true,
      emailVerified: false,
      mobile: '9876543210',
    );
    return AuthSessionEntity(
      user: currentUser!,
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    );
  }

  @override
  Future<void> logout() async {
    currentUser = null;
  }

  @override
  Future<AuthSessionEntity> register({
    required String fullName,
    required String email,
    required String password,
    String? mobile,
    UserRole role = UserRole.donor,
  }) async {
    currentUser = UserEntity(
      id: 'u2',
      fullName: fullName,
      email: email,
      mobile: mobile,
      role: UserRole.donor,
      active: true,
      emailVerified: false,
    );
    return AuthSessionEntity(
      user: currentUser!,
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    );
  }

  @override
  Future<ForgotPasswordResultEntity> requestPasswordReset({
    required String identifier,
  }) async {
    return const ForgotPasswordResultEntity(
      message: 'Prepared',
      externalDeliveryConfigured: false,
      devOnlyResetToken: 'dev-token-123456',
    );
  }

  @override
  Future<void> resetPassword({
    required String token,
    required String newPassword,
  }) async {}

  @override
  Future<UserEntity?> restoreSession() async => currentUser;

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
    return currentUser!;
  }
}

class _QueueAdapter implements HttpClientAdapter {
  _QueueAdapter(this.handler);

  final Future<ResponseBody> Function(RequestOptions options) handler;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    return handler(options);
  }
}

ResponseBody _jsonBody(Map<String, dynamic> data, int statusCode) {
  return ResponseBody.fromString(
    jsonEncode(data),
    statusCode,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );
}

void main() {
  group('AuthNotifier', () {
    test('restores valid session and transitions on login and logout', () async {
      final repo = _FakeAuthRepository();
      final container = ProviderContainer(
        overrides: [
          authRepositoryProvider.overrideWithValue(repo),
        ],
      );
      addTearDown(container.dispose);

      expect(container.read(authProvider).status, AuthStatus.initial);

      await container.read(authProvider.notifier).initializeSession();
      expect(container.read(authProvider).status, AuthStatus.unauthenticated);

      final ok = await container.read(authProvider.notifier).login(
            identifier: 'asha@example.com',
            password: 'Password123',
          );
      expect(ok, isTrue);
      expect(container.read(authProvider).status, AuthStatus.authenticated);
      expect(container.read(authProvider).user?.fullName, 'Asha Donor');

      await container.read(authProvider.notifier).logout();
      expect(container.read(authProvider).status, AuthStatus.unauthenticated);
      expect(container.read(authProvider).user, isNull);
    });
  });

  group('DioClient concurrent token refresh', () {
    test('coalesces concurrent 401 refreshes into a single refresh call', () async {
      final storage = _InMemoryTokenStorage()
        ..accessToken = 'expired-access'
        ..refreshToken = 'valid-refresh';

      var refreshCalls = 0;
      var expiredNotified = false;

      final mainDio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/api/v1'));
      mainDio.httpClientAdapter = _QueueAdapter((options) async {
        final authHeader = options.headers['Authorization'];
        if (authHeader == 'Bearer fresh-access') {
          return _jsonBody({'ok': true}, 200);
        }
        return _jsonBody({'message': 'Unauthorized'}, 401);
      });

      final refreshDio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/api/v1'));
      refreshDio.httpClientAdapter = _QueueAdapter((options) async {
        refreshCalls++;
        await Future<void>.delayed(const Duration(milliseconds: 25));
        return _jsonBody({
          'accessToken': 'fresh-access',
          'refreshToken': 'fresh-refresh',
        }, 200);
      });

      final client = DioClient(
        tokenStorage: storage,
        onSessionExpired: () => expiredNotified = true,
        dio: mainDio,
        refreshDio: refreshDio,
      );

      final responses = await Future.wait([
        client.get<Map<String, dynamic>>('/auth/me'),
        client.get<Map<String, dynamic>>('/users/me'),
      ]);

      expect(refreshCalls, 1);
      expect(expiredNotified, isFalse);
      expect(responses[0].data?['ok'], isTrue);
      expect(responses[1].data?['ok'], isTrue);
      expect(storage.accessToken, 'fresh-access');
      expect(storage.refreshToken, 'fresh-refresh');
    });
  });

  group('Auth form validation', () {
    testWidgets('LoginScreen validates empty fields before calling repository', (tester) async {
      final repo = _FakeAuthRepository();

      await tester.pumpWidget(
        ProviderScope(
          overrides: [authRepositoryProvider.overrideWithValue(repo)],
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            home: const LoginScreen(),
          ),
        ),
      );

      final loginButton = find.widgetWithText(FilledButton, 'Login');
      await tester.ensureVisible(loginButton);
      await tester.tap(loginButton);
      await tester.pump();

      expect(find.text('Please enter your email or mobile number.'), findsOneWidget);
      expect(find.text('Please enter your password.'), findsOneWidget);
    });

    testWidgets('RegisterScreen validates invalid email, weak password, and mismatch',
        (tester) async {
      final repo = _FakeAuthRepository();

      await tester.pumpWidget(
        ProviderScope(
          overrides: [authRepositoryProvider.overrideWithValue(repo)],
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            home: const RegisterScreen(),
          ),
        ),
      );

      await tester.enterText(find.byType(TextFormField).at(0), 'A');
      await tester.enterText(find.byType(TextFormField).at(1), 'bad-email');
      await tester.enterText(find.byType(TextFormField).at(2), '123');
      await tester.enterText(find.byType(TextFormField).at(3), 'weak');
      await tester.enterText(find.byType(TextFormField).at(4), 'different');

      await tester.ensureVisible(find.widgetWithText(FilledButton, 'Register'));
      await tester.tap(find.widgetWithText(FilledButton, 'Register'));
      await tester.pump();

      expect(find.text('Please enter at least 2 characters for your name.'), findsOneWidget);
      expect(find.text('Please enter a valid email address.'), findsOneWidget);
      expect(find.text('Enter a valid 10 to 15 digit mobile number.'), findsOneWidget);
      expect(find.text('Use 8+ chars with uppercase, lowercase, and a number.'), findsOneWidget);
      expect(find.text('Passwords do not match.'), findsOneWidget);
    });
  });
}
