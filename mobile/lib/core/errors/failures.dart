/// Domain-level failure representations decoupled from transport packages.
sealed class Failure {
  const Failure(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => '$runtimeType(message: $message, statusCode: $statusCode)';
}

final class NetworkFailure extends Failure {
  const NetworkFailure([super.message = 'Unable to reach the server. Check your network connection.']);
}

final class UnauthorizedFailure extends Failure {
  const UnauthorizedFailure([super.message = 'Your session has expired. Please sign in again.'])
      : super(statusCode: 401);
}

final class ForbiddenFailure extends Failure {
  const ForbiddenFailure([super.message = 'You do not have permission to perform this action.'])
      : super(statusCode: 403);
}

final class ValidationFailure extends Failure {
  const ValidationFailure(super.message, {this.fieldErrors = const {}, super.statusCode = 400});

  final Map<String, String> fieldErrors;
}

final class NotFoundFailure extends Failure {
  const NotFoundFailure([super.message = 'Requested resource was not found.'])
      : super(statusCode: 404);
}

final class ServerFailure extends Failure {
  const ServerFailure(super.message, {super.statusCode});
}

final class CacheFailure extends Failure {
  const CacheFailure([super.message = 'Failed to read or write local storage.']);
}

final class UnknownFailure extends Failure {
  const UnknownFailure([super.message = 'An unexpected error occurred.']);
}
