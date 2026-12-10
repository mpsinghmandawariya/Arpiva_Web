import 'package:arpiva/shared/enums/donation_status.dart';
import 'package:arpiva/shared/enums/user_role.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('DonationStatus', () {
    test('parses known API strings case-insensitively', () {
      expect(DonationStatus.fromApi('PICKER_ASSIGNED'), DonationStatus.pickerAssigned);
      expect(DonationStatus.fromApi('delivered'), DonationStatus.delivered);
      expect(DonationStatus.fromApi('COMPLETED'), DonationStatus.completed);
    });

    test('defaults unknown status to pending', () {
      expect(DonationStatus.fromApi('UNKNOWN'), DonationStatus.pending);
      expect(DonationStatus.fromApi(null), DonationStatus.pending);
    });
  });

  group('UserRole', () {
    test('parses all four ARPIVA roles', () {
      expect(UserRole.fromApi('DONOR'), UserRole.donor);
      expect(UserRole.fromApi('NGO'), UserRole.ngo);
      expect(UserRole.fromApi('PICKER'), UserRole.picker);
      expect(UserRole.fromApi('ADMIN'), UserRole.admin);
    });
  });
}
