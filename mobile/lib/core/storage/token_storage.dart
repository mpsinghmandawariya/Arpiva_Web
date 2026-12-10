import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

final tokenStorageProvider = Provider<TokenStorage>((ref) {
  return SecureTokenStorage();
});

/// Contract for persisting authentication tokens securely on the device.
abstract class TokenStorage {
  Future<String?> readAccessToken();
  Future<String?> readRefreshToken();
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  });
  Future<void> clearTokens();
}

class SecureTokenStorage implements TokenStorage {
  SecureTokenStorage({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  static const _accessTokenKey = 'arpiva_access_token';
  static const _refreshTokenKey = 'arpiva_refresh_token';

  final FlutterSecureStorage _storage;
  Future<void> _queue = Future<void>.value();

  Future<T> _serialized<T>(Future<T> Function() action) {
    final completer = Completer<T>();
    _queue = _queue.then((_) async {
      try {
        completer.complete(await action());
      } catch (error, stackTrace) {
        completer.completeError(error, stackTrace);
      }
    });
    return completer.future;
  }

  Future<String?> _readSafely(String key) {
    return _serialized(() async {
      try {
        return await _storage.read(key: key);
      } catch (_) {
        // On Web, concurrent key generation or stale ciphertext can throw a
        // WebCrypto OperationError; clear the unreadable key so the app recovers.
        await _deleteSafely(key);
        return null;
      }
    });
  }

  Future<void> _deleteSafely(String key) async {
    try {
      await _storage.delete(key: key);
    } catch (_) {
      // Ignore cleanup failures for already-unreadable storage entries.
    }
  }

  @override
  Future<String?> readAccessToken() => _readSafely(_accessTokenKey);

  @override
  Future<String?> readRefreshToken() => _readSafely(_refreshTokenKey);

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) {
    return _serialized(() async {
      // Write sequentially: flutter_secure_storage_web races on key creation if
      // two writes run concurrently via Future.wait.
      await _storage.write(key: _accessTokenKey, value: accessToken);
      await _storage.write(key: _refreshTokenKey, value: refreshToken);
    });
  }

  @override
  Future<void> clearTokens() {
    return _serialized(() async {
      await _deleteSafely(_accessTokenKey);
      await _deleteSafely(_refreshTokenKey);
    });
  }
}
