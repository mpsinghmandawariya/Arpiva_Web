import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_state.dart';
import '../../../../core/widgets/loading_widget.dart';
import '../../domain/entities/admin_entities.dart';

class AdminPlaceholderSection extends ConsumerWidget {
  const AdminPlaceholderSection({
    required this.title,
    required this.icon,
    required this.provider,
    super.key,
  });

  final String title;
  final IconData icon;
  final AutoDisposeFutureProvider<AdminPlaceholderEntity> provider;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncState = ref.watch(provider);

    return asyncState.when(
      loading: () => LoadingWidget(message: 'Loading $title...'),
      error: (err, _) => ErrorStateWidget(
        message: err.toString(),
        onRetry: () => ref.invalidate(provider),
      ),
      data: (data) => ListView(
        padding: const EdgeInsets.all(AppDimensions.screenPadding),
        children: [
          EmptyStateWidget(
            icon: icon,
            title: title,
            subtitle: data.message,
          ),
        ],
      ),
    );
  }
}
