import 'dart:typed_data';

import '../entities/donation_draft.dart';
import '../repositories/donation_repository.dart';

class UploadEvidenceImageUseCase {
  const UploadEvidenceImageUseCase(this._repository);
  final DonationRepository _repository;

  Future<UploadedEvidenceEntity> call({
    required String filePath,
    Uint8List? bytes,
    String? filename,
    void Function(double progress)? onProgress,
  }) {
    return _repository.uploadItemPhoto(
      filePath: filePath,
      bytes: bytes,
      filename: filename,
      onProgress: onProgress,
    );
  }
}
