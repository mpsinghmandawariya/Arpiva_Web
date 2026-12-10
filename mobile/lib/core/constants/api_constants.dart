import 'package:flutter/foundation.dart';

/// Central API configuration for ARPIVA mobile client.
///
/// Override at build/run time with:
/// `flutter run --dart-define=API_BASE_URL=http://YOUR_LAN_IP:3000/api/v1`
class ApiConstants {
  ApiConstants._();

  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_envBaseUrl.isNotEmpty) {
      return _envBaseUrl;
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      // Android Studio emulator host loopback
      return 'http://10.0.2.2:3000/api/v1';
    }
    return 'http://localhost:3000/api/v1';
  }

  static const String healthEndpoint = '/health';
  static const Duration connectTimeout = Duration(seconds: 8);
  static const Duration receiveTimeout = Duration(seconds: 10);
}
