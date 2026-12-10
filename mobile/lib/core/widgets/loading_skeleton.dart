import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import 'app_card.dart';
import 'responsive_layout.dart';

/// Clean non-blocking placeholder block rendered while module data loads asynchronously.
class SkeletonBox extends StatelessWidget {
  const SkeletonBox({
    this.width = double.infinity,
    required this.height,
    this.radius = 8,
    super.key,
  });

  final double width;
  final double height;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: AppColors.surfaceVariant,
        borderRadius: BorderRadius.circular(radius),
      ),
    );
  }
}

/// Immediate structured skeleton for dashboard KPIs and operational cards.
class PortalDashboardSkeleton extends StatelessWidget {
  const PortalDashboardSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: AppBreakpoints.pagePadding(context),
      child: ResponsivePageContainer(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SkeletonBox(height: 54, radius: 12),
            const SizedBox(height: AppDimensions.md),
            ResponsiveGrid(
              desktopColumns: 4,
              tabletColumns: 2,
              children: List.generate(
                4,
                (_) => const AppCard(
                  padding: EdgeInsets.all(AppDimensions.md),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SkeletonBox(width: 48, height: 24),
                      SizedBox(height: 8),
                      SkeletonBox(width: 96, height: 14),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: AppDimensions.lg),
            ResponsiveGrid(
              desktopColumns: 2,
              tabletColumns: 2,
              children: List.generate(
                2,
                (_) => const AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SkeletonBox(width: 180, height: 20),
                      SizedBox(height: 12),
                      SkeletonBox(height: 14),
                      SizedBox(height: 8),
                      SkeletonBox(width: 220, height: 14),
                      SizedBox(height: 16),
                      SkeletonBox(width: 140, height: 36),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Immediate structured skeleton for card-grid modules (requests, pickups, distributions, etc.).
class PortalCardListSkeleton extends StatelessWidget {
  const PortalCardListSkeleton({this.count = 4, super.key});

  final int count;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: AppBreakpoints.pagePadding(context),
      child: ResponsivePageContainer(
        child: ResponsiveGrid(
          tabletColumns: 2,
          desktopColumns: 2,
          children: List.generate(
            count,
            (_) => const AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      SkeletonBox(width: 140, height: 18),
                      SkeletonBox(width: 78, height: 24, radius: 12),
                    ],
                  ),
                  SizedBox(height: 12),
                  SkeletonBox(width: 210, height: 14),
                  SizedBox(height: 8),
                  SkeletonBox(height: 14),
                  SizedBox(height: 16),
                  SkeletonBox(height: 40, radius: 10),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
