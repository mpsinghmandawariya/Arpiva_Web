import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../constants/api_constants.dart';
import '../storage/token_storage.dart';
import 'api_endpoints.dart';
import 'api_exceptions.dart';

/// Zone key used by Riverpod providers to propagate a request [CancelToken].
const Symbol arpivaCancelTokenZoneKey = #arpivaCancelToken;

/// Callback notifier invoked when a refresh attempt fails and session must reset.
final sessionExpiredNotifierProvider = Provider<SessionExpiredNotifier>((ref) {
  return SessionExpiredNotifier();
});

class SessionExpiredNotifier extends ChangeNotifier {
  void notifyExpired() => notifyListeners();
}

final dioClientProvider = Provider<DioClient>((ref) {
  final tokenStorage = ref.watch(tokenStorageProvider);
  final expiredNotifier = ref.watch(sessionExpiredNotifierProvider);
  return DioClient(
    tokenStorage: tokenStorage,
    onSessionExpired: expiredNotifier.notifyExpired,
  );
});

/// Central configured Dio HTTP client for ARPIVA.
///
/// Automatically attaches bearer tokens and safely serializes concurrent
/// token refresh attempts on 401 responses.
class DioClient {
  DioClient({
    required TokenStorage tokenStorage,
    VoidCallback? onSessionExpired,
    Dio? dio,
    Dio? refreshDio,
  })  : _tokenStorage = tokenStorage,
        _onSessionExpired = onSessionExpired,
        _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: ApiConstants.baseUrl,
                connectTimeout: ApiConstants.connectTimeout,
                receiveTimeout: ApiConstants.receiveTimeout,
                headers: const {
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                },
              ),
            ),
        _refreshDio = refreshDio ??
            Dio(
              BaseOptions(
                baseUrl: ApiConstants.baseUrl,
                connectTimeout: ApiConstants.connectTimeout,
                receiveTimeout: ApiConstants.receiveTimeout,
                headers: const {
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                },
              ),
            ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          if (!_isAuthPublicPath(options.path)) {
            try {
              final token = await _tokenStorage.readAccessToken();
              if (token != null && token.isNotEmpty) {
                options.headers['Authorization'] = 'Bearer $token';
              }
            } catch (_) {
              // Do not convert local token storage issues into HTTP transport errors.
            }
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          if (error.type == DioExceptionType.cancel) {
            return handler.next(error);
          }
          final request = error.requestOptions;
          final statusCode = error.response?.statusCode;
          final alreadyRetried = request.extra['retried'] == true;

          if (statusCode == 401 && !alreadyRetried && !_isAuthPublicPath(request.path)) {
            final newAccessToken = await _refreshTokenSafely();
            if (newAccessToken != null && newAccessToken.isNotEmpty) {
              request.extra['retried'] = true;
              request.headers['Authorization'] = 'Bearer $newAccessToken';
              try {
                final retryResponse = await _dio.fetch<dynamic>(request);
                return handler.resolve(retryResponse);
              } on DioException catch (retryError) {
                return handler.next(retryError);
              }
            }
          }

          handler.next(error);
        },
      ),
    );
  }

  final TokenStorage _tokenStorage;
  final VoidCallback? _onSessionExpired;
  final Dio _dio;
  final Dio _refreshDio;

  Completer<String?>? _refreshCompleter;

  Dio get raw => _dio;

  bool _isAuthPublicPath(String path) {
    return path.contains(ApiEndpoints.login) ||
        path.contains(ApiEndpoints.register) ||
        path.contains(ApiEndpoints.refresh) ||
        path.contains(ApiEndpoints.logout) ||
        path.contains(ApiEndpoints.forgotPassword) ||
        path.contains(ApiEndpoints.resetPassword);
  }

  Future<String?> _refreshTokenSafely() async {
    if (_refreshCompleter != null) {
      return _refreshCompleter!.future;
    }

    final completer = Completer<String?>();
    _refreshCompleter = completer;

    try {
      final refreshToken = await _tokenStorage.readRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) {
        await _handleExpiredSession();
        completer.complete(null);
        return null;
      }

      final response = await _refreshDio.post<Map<String, dynamic>>(
        ApiEndpoints.refresh,
        data: {'refreshToken': refreshToken},
      );

      final data = response.data ?? const <String, dynamic>{};
      final accessToken = data['accessToken'] as String?;
      final nextRefreshToken = data['refreshToken'] as String?;

      if (accessToken == null ||
          accessToken.isEmpty ||
          nextRefreshToken == null ||
          nextRefreshToken.isEmpty) {
        await _handleExpiredSession();
        completer.complete(null);
        return null;
      }

      await _tokenStorage.saveTokens(
        accessToken: accessToken,
        refreshToken: nextRefreshToken,
      );

      completer.complete(accessToken);
      return accessToken;
    } catch (_) {
      await _handleExpiredSession();
      completer.complete(null);
      return null;
    } finally {
      _refreshCompleter = null;
    }
  }

  Future<void> _handleExpiredSession() async {
    await _tokenStorage.clearTokens();
    _onSessionExpired?.call();
  }

  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
    Options? options,
    CancelToken? cancelToken,
  }) async {
    try {
      final effectiveToken =
          cancelToken ?? Zone.current[arpivaCancelTokenZoneKey] as CancelToken?;
      return await _dio.get<T>(
        path,
        queryParameters: queryParameters,
        options: options,
        cancelToken: effectiveToken,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Response<T>> post<T>(
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    Options? options,
    CancelToken? cancelToken,
  }) async {
    try {
      final effectiveToken =
          cancelToken ?? Zone.current[arpivaCancelTokenZoneKey] as CancelToken?;
      return await _dio.post<T>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
        cancelToken: effectiveToken,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Response<T>> patch<T>(
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    Options? options,
    CancelToken? cancelToken,
  }) async {
    try {
      final effectiveToken =
          cancelToken ?? Zone.current[arpivaCancelTokenZoneKey] as CancelToken?;
      return await _dio.patch<T>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
        cancelToken: effectiveToken,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> checkHealth() async {
    final response = await get<Map<String, dynamic>>(ApiEndpoints.health);
    return response.data ?? <String, dynamic>{};
  }
}
