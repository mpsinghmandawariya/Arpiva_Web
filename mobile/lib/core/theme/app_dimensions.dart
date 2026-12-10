/// Consistent spacing, radii, and accessible sizing tokens for ARPIVA.
abstract final class AppDimensions {
  // Spacing scale
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double xxl = 24;
  static const double xxxl = 32;

  // Layout
  static const double screenPadding = 16;
  static const double sectionSpacing = 20;
  static const double maxContentWidth = 540;
  static const double maxWizardWidth = 1040;
  static const double maxEnterpriseWidth = 1360;

  // Corner radii
  static const double radiusSm = 10;
  static const double radiusMd = 14;
  static const double radiusLg = 18;
  static const double radiusXl = 24;
  static const double radiusPill = 999;

  // Touch targets & component sizes (minimum 48dp accessibility target)
  static const double buttonHeight = 50;
  static const double buttonHeightSm = 44;
  static const double inputHeight = 54;
  static const double bottomNavHeight = 72;

  // Icons
  static const double iconSm = 16;
  static const double iconMd = 20;
  static const double iconLg = 24;
  static const double iconXl = 40;
}
