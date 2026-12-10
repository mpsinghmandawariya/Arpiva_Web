import 'package:arpiva/core/constants/app_constants.dart';
import 'package:arpiva/core/theme/app_theme.dart';
import 'package:arpiva/core/widgets/arpiva_logo.dart';
import 'package:arpiva/core/widgets/category_chip.dart';
import 'package:arpiva/core/widgets/donation_timeline.dart';
import 'package:arpiva/core/widgets/empty_state.dart';
import 'package:arpiva/core/widgets/error_state.dart';
import 'package:arpiva/core/widgets/ngo_card.dart';
import 'package:arpiva/core/widgets/password_field.dart';
import 'package:arpiva/core/widgets/primary_button.dart';
import 'package:arpiva/core/widgets/secondary_button.dart';
import 'package:arpiva/core/widgets/status_badge.dart';
import 'package:arpiva/shared/enums/donation_status.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Widget wrap(Widget child) {
    return MaterialApp(
      theme: AppTheme.lightTheme,
      home: Scaffold(body: child),
    );
  }

  testWidgets('ArpivaLogo renders app name and tagline', (tester) async {
    await tester.pumpWidget(
      wrap(
        const ArpivaLogo(showWordmark: true, showTagline: true),
      ),
    );

    expect(find.text(AppConstants.appName), findsOneWidget);
    expect(find.text(AppConstants.appTagline), findsOneWidget);
  });

  testWidgets('PrimaryButton triggers callback and disables while loading', (tester) async {
    var tapped = 0;

    await tester.pumpWidget(
      wrap(
        PrimaryButton(
          label: 'Donate Now',
          onPressed: () => tapped++,
        ),
      ),
    );

    await tester.tap(find.text('Donate Now'));
    expect(tapped, 1);

    await tester.pumpWidget(
      wrap(
        PrimaryButton(
          label: 'Donate Now',
          isLoading: true,
          onPressed: () => tapped++,
        ),
      ),
    );

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.text('Donate Now'), findsNothing);
  });

  testWidgets('SecondaryButton and PasswordField visibility toggle work', (tester) async {
    var secondaryTapped = false;

    await tester.pumpWidget(
      wrap(
        Column(
          children: [
            const PasswordField(),
            SecondaryButton(
              label: 'Cancel',
              onPressed: () => secondaryTapped = true,
            ),
          ],
        ),
      ),
    );

    await tester.tap(find.byIcon(Icons.visibility_outlined));
    await tester.pump();
    expect(find.byIcon(Icons.visibility_off_outlined), findsOneWidget);

    await tester.tap(find.text('Cancel'));
    expect(secondaryTapped, isTrue);
  });

  testWidgets('NgoCard only shows verified icon when explicitly verified', (tester) async {
    await tester.pumpWidget(
      wrap(
        Column(
          children: [
            NgoCard(
              name: 'Verified Care',
              location: 'Jaipur',
              acceptedCategories: const ['Books'],
              isVerified: true,
              onSelect: () {},
            ),
            NgoCard(
              name: 'Pending Org',
              location: 'Udaipur',
              acceptedCategories: const ['Clothes'],
              isVerified: false,
              onSelect: () {},
            ),
          ],
        ),
      ),
    );

    expect(find.byIcon(Icons.verified_rounded), findsOneWidget);
  });

  testWidgets('CategoryChip, StatusBadge, DonationTimeline, EmptyState, and ErrorState render',
      (tester) async {
    var retried = false;

    await tester.pumpWidget(
      wrap(
        SingleChildScrollView(
          child: Column(
            children: [
              CategoryChip(label: 'Books', selected: true, onSelected: () {}),
              const StatusBadge(status: DonationStatus.distributed),
              const DonationTimeline(
                stages: [
                  DonationTimelineStage(status: DonationStatus.delivered, isCompleted: true),
                  DonationTimelineStage(
                    status: DonationStatus.distributed,
                    isCompleted: false,
                    isCurrent: true,
                  ),
                ],
              ),
              const EmptyStateWidget(
                title: 'No Donations Yet',
                subtitle: 'Your submitted items will appear here.',
              ),
              ErrorStateWidget(
                message: 'Network failure',
                onRetry: () => retried = true,
              ),
            ],
          ),
        ),
      ),
    );

    expect(find.text('Books'), findsOneWidget);
    expect(find.text('Distributed'), findsNWidgets(2));
    expect(find.text('No Donations Yet'), findsOneWidget);

    await tester.tap(find.text('Try Again'));
    expect(retried, isTrue);
  });
}
