import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'dio_client.dart';

/// Runs an asynchronous provider loader with automatic `Dio` [CancelToken]
/// cancellation if the provider is disposed before completion, and keeps the
/// resolved value cached across route/tab switches for the active user session.
Future<T> runCachedCancellable<T>(
  Ref ref,
  Future<T> Function() loader,
) async {
  final cancelToken = CancelToken();
  var completed = false;

  ref.onDispose(() {
    if (!completed && !cancelToken.isCancelled) {
      cancelToken.cancel('Navigated away from module');
    }
  });

  final result = await runZoned(
    loader,
    zoneValues: {arpivaCancelTokenZoneKey: cancelToken},
  );

  completed = true;
  ref.keepAlive();
  return result;
}
