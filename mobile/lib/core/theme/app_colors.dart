import 'package:flutter/material.dart';

/// Centralized brand color palette for ARPIVA.
///
/// Warm, trustworthy, human-centered palette comfortable for both young
/// and elderly users.
abstract final class AppColors {
  // Brand Identity
  static const Color primary = Color(0xFF174B3C); // Forest Green
  static const Color primaryDark = Color(0xFF0E3127);
  static const Color primaryLight = Color(0xFFE4EFEA);

  static const Color secondary = Color(0xFF527C68); // Muted Green
  static const Color secondaryLight = Color(0xFFEAF2EE);

  static const Color accent = Color(0xFFD8A45B); // Warm Gold
  static const Color accentDark = Color(0xFFA9772D);
  static const Color accentLight = Color(0xFFFBF2E3);

  // Surfaces & Neutrals
  static const Color background = Color(0xFFF7F4EC); // Warm Ivory
  static const Color surface = Color(0xFFFFFFFF); // White
  static const Color surfaceVariant = Color(0xFFF0EDE4);
  static const Color border = Color(0xFFE2DFD5);
  static const Color divider = Color(0xFFECE9DF);
  static const Color shadow = Color(0x0D123D32);

  // Typography
  static const Color textPrimary = Color(0xFF202A26); // Dark Charcoal
  static const Color textSecondary = Color(0xFF777F7A); // Muted Grey
  static const Color textMuted = Color(0xFF939A95);
  static const Color textOnPrimary = Color(0xFFFFFFFF);

  // Semantic Status
  static const Color success = Color(0xFF2E7D5B);
  static const Color successLight = Color(0xFFE7F4ED);

  static const Color warning = Color(0xFFD98A1C); // Amber
  static const Color warningLight = Color(0xFFFFF4E3);

  static const Color error = Color(0xFFC94A4A); // Soft Red
  static const Color errorLight = Color(0xFFFDECEC);

  static const Color info = Color(0xFF2D6CB5);
  static const Color infoLight = Color(0xFFEAF2FC);
}
