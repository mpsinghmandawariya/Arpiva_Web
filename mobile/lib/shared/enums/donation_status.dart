enum DonationStatus {
  draft('DRAFT', 'Draft'),
  pending('PENDING', 'Pending Acceptance'),
  accepted('ACCEPTED', 'Accepted by NGO'),
  pickerAssigned('PICKER_ASSIGNED', 'Picker Assigned'),
  pickedUp('PICKED_UP', 'Picked Up'),
  inTransit('IN_TRANSIT', 'In Transit'),
  delivered('DELIVERED', 'Delivered to NGO'),
  receiptConfirmed('RECEIPT_CONFIRMED', 'Receipt Confirmed'),
  distributed('DISTRIBUTED', 'Distributed'),
  completed('COMPLETED', 'Completed'),
  rejected('REJECTED', 'Rejected'),
  cancelled('CANCELLED', 'Cancelled'),
  failedPickup('FAILED_PICKUP', 'Pickup Failed');

  const DonationStatus(this.apiValue, this.label);

  final String apiValue;
  final String label;

  static DonationStatus fromApi(String? value) {
    return DonationStatus.values.firstWhere(
      (status) => status.apiValue == value?.toUpperCase(),
      orElse: () => DonationStatus.pending,
    );
  }
}
