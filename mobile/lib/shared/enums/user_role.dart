enum UserRole {
  donor('DONOR', 'Donor'),
  ngo('NGO', 'NGO'),
  picker('PICKER', 'Picker'),
  admin('ADMIN', 'Admin');

  const UserRole(this.apiValue, this.label);

  final String apiValue;
  final String label;

  static UserRole fromApi(String? value) {
    return UserRole.values.firstWhere(
      (role) => role.apiValue == value?.toUpperCase(),
      orElse: () => UserRole.donor,
    );
  }
}
