import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../domain/entities/donation_record_entity.dart';
import '../../domain/repositories/history_repository.dart';
import '../datasources/history_remote_datasource.dart';

class HistoryRepositoryImpl implements HistoryRepository {
  const HistoryRepositoryImpl(this._remoteDataSource);

  final HistoryRemoteDataSource _remoteDataSource;

  @override
  Future<List<DonationRecordEntity>> getDonations() async {
    try {
      return await _remoteDataSource.getDonations();
    } on ApiException catch (e) {
      if (e.statusCode == 404) {
        throw const NotFoundFailure(
          'Donation history API (/api/v1/donations) is not implemented on the backend yet. It will connect in Phase 4.',
        );
      }
      throw e.toFailure();
    }
  }

  @override
  Future<DonationRecordEntity> getDonationDetails(String id) async {
    try {
      return await _remoteDataSource.getDonationDetails(id);
    } on ApiException catch (e) {
      if (e.statusCode == 404) {
        throw const NotFoundFailure(
          'Donation details API (/api/v1/donations/:id) is not implemented on the backend yet.',
        );
      }
      throw e.toFailure();
    }
  }
}
