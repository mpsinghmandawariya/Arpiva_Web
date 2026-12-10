import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_text_styles.dart';
import 'custom_text_field.dart';

/// Reusable confirmation dialog helper for destructive or irreversible actions.
abstract final class ConfirmationDialog {
  static Future<bool> show(
    BuildContext context, {
    required String title,
    required String message,
    String confirmLabel = 'Confirm',
    String cancelLabel = 'Cancel',
    bool destructive = false,
  }) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title, style: AppTextStyles.titleLarge),
        content: Text(message, style: AppTextStyles.bodyLarge),
        actionsPadding: const EdgeInsets.fromLTRB(
          AppDimensions.lg,
          0,
          AppDimensions.lg,
          AppDimensions.lg,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(cancelLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: FilledButton.styleFrom(
              minimumSize: const Size(100, AppDimensions.buttonHeightSm),
              backgroundColor: destructive ? AppColors.error : AppColors.primary,
            ),
            child: Text(confirmLabel),
          ),
        ],
      ),
    );
    return result ?? false;
  }

  /// Displays a dialog with a validated text input whose controller lifecycle is
  /// bound safely to the dialog's own widget state.
  static Future<String?> promptText(
    BuildContext context, {
    required String title,
    required String subtitle,
    required String fieldLabel,
    required String confirmLabel,
    String? hintText,
    bool requiredInput = true,
    int minLength = 5,
    bool destructive = false,
  }) {
    return showDialog<String?>(
      context: context,
      builder: (_) => _TextPromptDialog(
        title: title,
        subtitle: subtitle,
        fieldLabel: fieldLabel,
        confirmLabel: confirmLabel,
        hintText: hintText,
        requiredInput: requiredInput,
        minLength: minLength,
        destructive: destructive,
      ),
    );
  }
}

class _TextPromptDialog extends StatefulWidget {
  const _TextPromptDialog({
    required this.title,
    required this.subtitle,
    required this.fieldLabel,
    required this.confirmLabel,
    this.hintText,
    this.requiredInput = true,
    this.minLength = 5,
    this.destructive = false,
  });

  final String title;
  final String subtitle;
  final String fieldLabel;
  final String confirmLabel;
  final String? hintText;
  final bool requiredInput;
  final int minLength;
  final bool destructive;

  @override
  State<_TextPromptDialog> createState() => _TextPromptDialogState();
}

class _TextPromptDialogState extends State<_TextPromptDialog> {
  final _formKey = GlobalKey<FormState>();
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.title, style: AppTextStyles.titleLarge),
      content: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.subtitle, style: AppTextStyles.bodyMedium),
            const SizedBox(height: AppDimensions.md),
            CustomTextField(
              label: widget.fieldLabel,
              controller: _controller,
              hintText: widget.hintText,
              maxLines: 2,
              validator: widget.requiredInput
                  ? (v) => v == null || v.trim().length < widget.minLength
                      ? 'Enter at least ${widget.minLength} characters'
                      : null
                  : null,
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(null),
          child: const Text('Cancel'),
        ),
        FilledButton(
          style: widget.destructive
              ? FilledButton.styleFrom(backgroundColor: AppColors.error)
              : null,
          onPressed: () {
            if (!(_formKey.currentState?.validate() ?? false)) return;
            Navigator.of(context).pop(_controller.text.trim());
          },
          child: Text(widget.confirmLabel),
        ),
      ],
    );
  }
}
