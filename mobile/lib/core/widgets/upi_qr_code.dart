import 'package:flutter/material.dart';
import 'package:qr/qr.dart';

import '../theme/app_colors.dart';

/// Pure-Dart UPI QR code widget rendered cleanly via [CustomPainter].
class UpiQrCodeWidget extends StatelessWidget {
  const UpiQrCodeWidget({
    required this.data,
    this.size = 200,
    super.key,
  });

  final String data;
  final double size;

  @override
  Widget build(BuildContext context) {
    final qrCode = QrCode.fromData(
      data: data,
      errorCorrectLevel: QrErrorCorrectLevel.M,
    );
    final qrImage = QrImage(qrCode);

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: CustomPaint(
        size: Size.square(size),
        painter: _QrCodePainter(qrImage),
      ),
    );
  }
}

class _QrCodePainter extends CustomPainter {
  const _QrCodePainter(this.qrImage);

  final QrImage qrImage;

  @override
  void paint(Canvas canvas, Size size) {
    final count = qrImage.moduleCount;
    if (count == 0) return;

    final paint = Paint()..color = const Color(0xFF174B3C);
    final cellSize = size.width / count;

    for (var row = 0; row < count; row++) {
      for (var col = 0; col < count; col++) {
        if (qrImage.isDark(row, col)) {
          canvas.drawRect(
            Rect.fromLTWH(
              col * cellSize,
              row * cellSize,
              cellSize + 0.35,
              cellSize + 0.35,
            ),
            paint,
          );
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _QrCodePainter oldDelegate) =>
      oldDelegate.qrImage != qrImage;
}
