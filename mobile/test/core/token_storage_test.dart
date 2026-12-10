import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:arpiva/core/network/dio_client.dart';
import 'package:arpiva/core/storage/token_storage.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

class _TrackingFlutterSecureStorage extends Fake implements FlutterSecureStorage {
  int inFlightWrites = 0;
  int maxConcurrentWrites = 0;
  bool throwOnRead = false;
  final Map<String, String> store = {};
  final List<String> deletedKeys = [];

  @override
  Future<void> write({
    required String key,
    required String? value,
    IOSOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    MacOsOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    inFlightWrites++;
    if (inFlightWrites > maxConcurrentWrites) {
      maxConcurrentWrites = inFlightWrites;
    }
    await Future<void>.delayed(const Duration(milliseconds: 5));
    if (value == null) {
      store.remove(key);
    } else {
      store[key] = value;
    }
    inFlightWrites--;
  }

  @override
  Future<String?> read({
    required String key,
    IOSOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    MacOsOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    if (throwOnRead) {
      throw StateError('Simulated WebCrypto OperationError');
    }
    return store[key];
  }

  @override
  Future<void> delete({
    required String key,
    IOSOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    MacOsOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    deletedKeys.add(key);
    store.remove(key);
  }
}

class _ThrowingTokenStorage implements TokenStorage {
  @override
  Future<void> clearTokens() async {}

  @override
  Future<String?> readAccessToken() async {
    throw StateError('Simulated unreadable token');
  }

  @override
  Future<String?> readRefreshToken() async => null;

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {}
}

class _StubAdapter implements HttpClientAdapter {
  RequestOptions? lastOptions;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    lastOptions = options;
    return ResponseBody.fromString(
      jsonEncode([
        {'id': 'cat-1', 'categoryName': 'Books'},
      ]),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

void main() {
  group('SecureTokenStorage', () {
    test('writes access and refresh tokens sequentially without concurrency', () async {
      final fake = _TrackingFlutterSecureStorage();
      final storage = SecureTokenStorage(storage: fake);

      await storage.saveTokens(
        accessToken: 'access-123',
        refreshToken: 'refresh-456',
      );

      expect(fake.maxConcurrentWrites, 1);
      expect(await storage.readAccessToken(), 'access-123');
      expect(await storage.readRefreshToken(), 'refresh-456');
    });

    test('clears corrupted entry and returns null when storage read throws', () async {
      final fake = _TrackingFlutterSecureStorage()
        ..store['arpiva_access_token'] = 'corrupt'
        ..throwOnRead = true;
      final storage = SecureTokenStorage(storage: fake);

      final token = await storage.readAccessToken();

      expect(token, isNull);
      expect(fake.deletedKeys, contains('arpiva_access_token'));
    });
  });

  group('DioClient interceptor safety', () {
    test('still performs public GET when token storage throws', () async {
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/api/v1'));
      final adapter = _StubAdapter();
      dio.httpClientAdapter = adapter;

      final client = DioClient(
        tokenStorage: _ThrowingTokenStorage(),
        dio: dio,
      );

      final response = await client.get<dynamic>('/categories');

      expect(response.statusCode, 200);
      expect(response.data, isA<List<dynamic>>());
      expect(adapter.lastOptions?.headers.containsKey('Authorization'), isFalse);
    });
  });
}
