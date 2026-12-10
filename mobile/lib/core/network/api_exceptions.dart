import 'package:dio/dio.dart';

import '../errors/failures.dart';

/// Data-layer exception wrapping transport and HTTP errors before mapping to [Failure].
class ApiException implements Exception {
  const ApiException({
    required this.message,
    this.statusCode,
    this.isNetworkError = false,
  });

  final String message;
  final int? statusCode;
  final bool isNetworkError;

  factory ApiException.fromDioException(DioException error) {
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return const ApiException(
          message: 'Request timed out. Please try again.',
          isNetworkError: true,
        );
      case DioExceptionType.connectionError:
        return const ApiException(
          message: 'Could not connect to the ARPIVA server.',
          isNetworkError: true,
        );
      case DioExceptionType.cancel:
        return const ApiException(
          message: 'Request was cancelled.',
          isNetworkError: true,
        );
      case DioExceptionType.badResponse:
        final statusCode = error.response?.statusCode;
        final serverMessage = _extractMessage(error.response?.data);
        return ApiException(
          message: serverMessage ?? _defaultMessageForStatus(statusCode),
          statusCode: statusCode,
        );
      case DioExceptionType.badCertificate:
      case DioExceptionType.unknown:
        return ApiException(
          message: error.message ?? 'Unexpected network error.',
          isNetworkError: true,
        );
    }
  }

  Failure toFailure() {
    if (isNetworkError) {
      return NetworkFailure(message);
    }
    switch (statusCode) {
      case 400:
      case 422:
        return ValidationFailure(message, statusCode: statusCode);
      case 401:
        return UnauthorizedFailure(message);
      case 403:
        return ForbiddenFailure(message);
      case 404:
        return NotFoundFailure(message);
      default:
        return ServerFailure(message, statusCode: statusCode);
    }
  }

  static String? _extractMessage(dynamic data) {
    if (data is Map<String, dynamic>) {
      final msg = data['message'];
      if (msg is String && msg.isNotEmpty) {
        return msg;
      }
      if (msg is List && msg.isNotEmpty) {
        return msg.map((e) => e.toString()).join(', ');
      }
    }
    return null;
  }

  static String _defaultMessageForStatus(int? statusCode) {
    if (statusCode == null) return 'Server request failed.';
    if (statusCode == 401) return 'Authentication required.';
    if (statusCode == 403) return 'Access denied.';
    if (statusCode == 404) return 'Resource not found.';
    if (statusCode >= 500) return 'Server error ($statusCode). Please try again later.';
    return 'Request failed ($statusCode).';
  }

  @override
  String toString() => 'ApiException(statusCode: $statusCode, message: $message)';
}
