# ARPIVA Mobile (Flutter)

Feature-First Clean Architecture Flutter client for ARPIVA.

## Architecture Layers

- `lib/app/` — App shell (`ArpivaApp`) and startup bootstrap (`AppInitializer`).
- `lib/core/` — Design system (`theme/`), GoRouter navigation (`routing/`), Dio networking & typed exceptions (`network/`), secure token storage (`storage/`), domain failures (`errors/`), constants (`constants/`), and reusable UI components (`widgets/`).
- `lib/features/` — Independent features organized into `data/`, `domain/`, and `presentation/` layers as each stage is implemented.
- `lib/shared/` — Cross-feature enums (`UserRole`, `DonationStatus`) and shared models (`PaginatedResponse`).

## Local Commands

```bash
flutter create --platforms=android .   # Run once if android/ has not been generated yet
flutter pub get
flutter analyze
flutter test
flutter run
```
