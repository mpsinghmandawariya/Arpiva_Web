import 'package:arpiva/core/errors/failures.dart';
import 'package:arpiva/core/network/api_exceptions.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('ApiException', () {
    test('maps connection timeout to NetworkFailure', () {
      final dioError = DioException(
        requestOptions: RequestOptions(path: '/health'),
        type: DioExceptionType.connectionTimeout,
      );

      final exception = ApiException.fromDioException(dioError);
      final failure = exception.toFailure();

      expect(exception.isNetworkError, isTrue);
      expect(failure, isA<NetworkFailure>());
    });

    test('maps 401 badResponse to UnauthorizedFailure with server message', () {
      final requestOptions = RequestOptions(path: '/auth/login');
      final dioError = DioException(
        requestOptions: requestOptions,
        type: DioExceptionType.badResponse,
        response: Response(
          requestOptions: requestOptions,
          statusCode: 401,
          data: {'message': 'Invalid credentials'},
        ),
      );

      final failure = ApiException.fromDioException(dioError).toFailure();

      expect(failure, isA<UnauthorizedFailure>());
      expect(failure.message, 'Invalid credentials');
    });

    test('maps 400 validation array message to ValidationFailure', () {
      final requestOptions = RequestOptions(path: '/donations');
      final dioError = DioException(
        requestOptions: requestOptions,
        type: DioExceptionType.badResponse,
        response: Response(
          requestOptions: requestOptions,
          statusCode: 400,
          data: {
            'message': ['itemName should not be empty', 'quantity must be positive'],
          },
        ),
      );

      final failure = ApiException.fromDioException(dioError).toFailure();

      expect(failure, isA<ValidationFailure>());
      expect(failure.message, contains('itemName should not be empty'));
    });
  });
}
