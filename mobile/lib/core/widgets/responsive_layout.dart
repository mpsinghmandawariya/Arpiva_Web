import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_text_styles.dart';
import 'arpiva_logo.dart';

/// Responsive width breakpoints and layout builders for ARPIVA's full-screen
/// enterprise web/desktop experience and mobile screens.
abstract final class AppBreakpoints {
  static const double tablet = 720;
  static const double desktop = 1040;
  static const double wide = 1280;

  static bool isCompact(BuildContext context) =>
      MediaQuery.sizeOf(context).width < tablet;

  static bool isDesktop(BuildContext context) =>
      MediaQuery.sizeOf(context).width >= desktop;

  static EdgeInsets pagePadding(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    if (width >= wide) {
      return const EdgeInsets.symmetric(horizontal: 32, vertical: 24);
    }
    if (width >= tablet) {
      return const EdgeInsets.symmetric(horizontal: 24, vertical: 20);
    }
    return const EdgeInsets.all(AppDimensions.screenPadding);
  }
}

/// Centers content only on ultra-wide monitors (> maxWidth) while letting
/// screens expand naturally across desktop/web viewports instead of locking
/// them to a 540px phone strip.
class ResponsivePageContainer extends StatelessWidget {
  const ResponsivePageContainer({
    required this.child,
    this.maxWidth = AppDimensions.maxEnterpriseWidth,
    this.padding,
    super.key,
  });

  final Widget child;
  final double maxWidth;
  final EdgeInsets? padding;

  @override
  Widget build(BuildContext context) {
    final effectiveChild = padding != null
        ? Padding(padding: padding!, child: child)
        : child;

    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: effectiveChild,
      ),
    );
  }
}

/// Evenly distributes [children] across 1, 2, or 3 columns based on viewport width.
class ResponsiveGrid extends StatelessWidget {
  const ResponsiveGrid({
    required this.children,
    this.spacing = AppDimensions.lg,
    this.runSpacing = AppDimensions.lg,
    this.tabletColumns = 2,
    this.desktopColumns = 3,
    super.key,
  });

  final List<Widget> children;
  final double spacing;
  final double runSpacing;
  final int tabletColumns;
  final int desktopColumns;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final columns = width >= AppBreakpoints.desktop
            ? desktopColumns
            : width >= AppBreakpoints.tablet
                ? tabletColumns
                : 1;

        if (columns <= 1) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < children.length; i++) ...[
                children[i],
                if (i < children.length - 1) SizedBox(height: runSpacing),
              ],
            ],
          );
        }

        final rows = <Widget>[];
        for (var i = 0; i < children.length; i += columns) {
          final rowChildren = <Widget>[];
          for (var j = 0; j < columns; j++) {
            final idx = i + j;
            rowChildren.add(
              Expanded(
                child: idx < children.length
                    ? children[idx]
                    : const SizedBox.shrink(),
              ),
            );
            if (j < columns - 1) {
              rowChildren.add(SizedBox(width: spacing));
            }
          }
          rows.add(
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: rowChildren,
            ),
          );
          if (i + columns < children.length) {
            rows.add(SizedBox(height: runSpacing));
          }
        }

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: rows,
        );
      },
    );
  }
}

/// Full-viewport enterprise split layout for authentication screens on desktop/web,
/// gracefully collapsing into a clean centered column on phones/tablets.
class EnterpriseSplitAuthLayout extends StatelessWidget {
  const EnterpriseSplitAuthLayout({
    required this.formCard,
    this.subtitle =
        'Transparent donation logistics connecting verified Donors, NGOs, Pickers, and Platform Admins.',
    super.key,
  });

  final Widget formCard;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    if (width < 900) {
      return SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(AppDimensions.screenPadding),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Center(
                    child: ArpivaLogo(
                      size: 60,
                      showWordmark: true,
                      showTagline: true,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.xl),
                  formCard,
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Row(
      children: [
        Expanded(
          flex: 5,
          child: Container(
            color: AppColors.primary,
            padding: const EdgeInsets.symmetric(horizontal: 56, vertical: 48),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const ArpivaLogo(size: 38, showWordmark: false),
                    ),
                    const SizedBox(width: 14),
                    Text(
                      'ARPIVA',
                      style: AppTextStyles.headlineMedium.copyWith(
                        color: AppColors.textOnPrimary,
                        letterSpacing: 1.5,
                      ),
                    ),
                  ],
                ),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 500),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Every contribution tracked from doorstep to beneficiary.',
                        style: AppTextStyles.displayLarge.copyWith(
                          color: AppColors.textOnPrimary,
                          fontSize: 36,
                          height: 1.2,
                        ),
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      Text(
                        subtitle,
                        style: AppTextStyles.bodyLarge.copyWith(
                          color: AppColors.textOnPrimary.withValues(alpha: 0.85),
                          height: 1.5,
                        ),
                      ),
                      const SizedBox(height: AppDimensions.xxxl),
                      const _AuthHighlightRow(
                        icon: Icons.verified_user_outlined,
                        title: 'Verified NGOs & Pickers',
                        body:
                            'Check picker identity badges and organization verification before handoff.',
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      const _AuthHighlightRow(
                        icon: Icons.local_shipping_outlined,
                        title: 'Live Chain of Custody',
                        body:
                            'Photo proof at item listing, doorstep pickup, NGO delivery, and receipt.',
                      ),
                      const SizedBox(height: AppDimensions.lg),
                      const _AuthHighlightRow(
                        icon: Icons.dashboard_customize_outlined,
                        title: 'Four Integrated Portals',
                        body:
                            'Dedicated workspaces for Donors, NGOs, Pickers, and Platform Admins.',
                      ),
                    ],
                  ),
                ),
                Text(
                  'ARPIVA Smart Donation Logistics Platform',
                  style: AppTextStyles.bodySmall.copyWith(
                    color: AppColors.textOnPrimary.withValues(alpha: 0.65),
                  ),
                ),
              ],
            ),
          ),
        ),
        Expanded(
          flex: 5,
          child: Container(
            color: AppColors.background,
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(
                  horizontal: 40,
                  vertical: 32,
                ),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 500),
                  child: formCard,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _AuthHighlightRow extends StatelessWidget {
  const _AuthHighlightRow({
    required this.icon,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: AppColors.accent.withValues(alpha: 0.2),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: AppColors.accent, size: 22),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppTextStyles.titleMedium.copyWith(
                  color: AppColors.textOnPrimary,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                body,
                style: AppTextStyles.bodySmall.copyWith(
                  color: AppColors.textOnPrimary.withValues(alpha: 0.78),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
