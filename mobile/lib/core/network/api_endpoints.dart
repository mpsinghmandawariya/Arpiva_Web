/// Centralized API endpoint paths matching the NestJS `/api/v1` contract.
abstract final class ApiEndpoints {
  static const String health = '/health';

  // Auth
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String logout = '/auth/logout';
  static const String refresh = '/auth/refresh';
  static const String authMe = '/auth/me';
  static const String forgotPassword = '/auth/forgot-password';
  static const String resetPassword = '/auth/reset-password';

  // Users & Addresses
  static const String currentUser = '/users/me';
  static const String addresses = '/addresses';

  // Categories & NGOs
  static const String categories = '/categories';
  static const String ngos = '/ngos';
  static String ngoDetails(String id) => '/ngos/$id';
  static String ngoRequirementsById(String id) => '/ngos/$id/requirements';
  static const String ngoRegister = '/ngos/register';
  static const String ngoMe = '/ngos/me';
  static const String ngoDashboard = '/ngos/me/dashboard';
  static const String ngoReports = '/ngos/me/reports';
  static const String ngoMoneyDonations = '/ngos/me/money-donations';
  static const String ngoLogo = '/ngos/me/logo';
  static const String ngoDocuments = '/ngos/me/documents';
  static const String ngoPickers = '/ngos/me/pickers';
  static const String ngoIncomingDonations = '/ngos/me/donations';
  static String ngoDonationDetails(String id) => '/ngos/me/donations/$id';
  static String acceptNgoDonation(String id) => '/ngos/me/donations/$id/accept';
  static String rejectNgoDonation(String id) => '/ngos/me/donations/$id/reject';
  static String assignNgoDonationPicker(String id) =>
      '/ngos/me/donations/$id/assign-picker';
  static String confirmNgoReceipt(String id) =>
      '/ngos/me/donations/$id/confirm-receipt';
  static const String ngoDistributions = '/ngos/me/distributions';
  static String ngoDistributionProof(String id) =>
      '/ngos/me/donations/$id/distribution-proof';
  static String ngoRecordDistribution(String id) =>
      '/ngos/me/donations/$id/distributions';
  static String ngoCompleteDonation(String id) =>
      '/ngos/me/donations/$id/complete';
  static const String ngoRequirements = '/ngo-requirements';
  static String ngoRequirementById(String id) => '/ngo-requirements/$id';

  // Pickers & Pickups
  static const String pickerRegister = '/pickers/register';
  static const String pickerMe = '/pickers/me';
  static const String pickerVerification = '/pickers/me/verification';
  static const String pickerAvailability = '/pickers/me/availability';
  static const String pickerDocuments = '/pickers/me/documents';
  static const String pickerAvailableDonations = '/pickers/available-donations';
  static String pickerPickDonation(String donationId) =>
      '/pickers/donations/$donationId/pick';
  static const String pickerAssignments = '/pickers/me/assignments';
  static String pickerAssignmentDetails(String id) =>
      '/pickers/me/assignments/$id';
  static String pickerConfirmAssignment(String id) =>
      '/pickers/assignments/$id/confirm';
  static String pickerArrivePickup(String id) =>
      '/pickers/assignments/$id/arrive-pickup';
  static String pickerUploadPickupProof(String id) =>
      '/pickers/assignments/$id/pickup-proof';
  static String pickerConfirmPickup(String id) =>
      '/pickers/assignments/$id/confirm-pickup';
  static String pickerStartTransit(String id) =>
      '/pickers/assignments/$id/start-transit';
  static String pickerArriveDelivery(String id) =>
      '/pickers/assignments/$id/arrive-delivery';
  static String pickerUploadDeliveryProof(String id) =>
      '/pickers/assignments/$id/delivery-proof';
  static String pickerConfirmDelivery(String id) =>
      '/pickers/assignments/$id/confirm-delivery';
  static String pickerFailAssignment(String id) =>
      '/pickers/assignments/$id/fail';

  // Admin
  static const String adminDashboard = '/admin/dashboard';
  static const String adminUsers = '/admin/users';
  static String adminUserDetails(String id) => '/admin/users/$id';
  static String adminUserStatus(String id) => '/admin/users/$id/status';
  static const String adminNgos = '/admin/ngos';
  static String adminNgoDetails(String id) => '/admin/ngos/$id';
  static String adminVerifyNgo(String id) => '/admin/ngos/$id/verify';
  static String adminRequestNgoInfo(String id) => '/admin/ngos/$id/request-info';
  static String adminNgoStatus(String id) => '/admin/ngos/$id/status';
  static String adminNgoUpi(String id) => '/admin/ngos/$id/upi';
  static const String adminMoneyQr = '/admin/money-qr';
  static const String adminPickers = '/admin/pickers';
  static String adminVerifyPicker(String id) => '/admin/pickers/$id/verify';
  static String adminPickerStatus(String id) => '/admin/pickers/$id/status';
  static const String adminDonations = '/admin/donations';
  static String adminDonationDetails(String id) => '/admin/donations/$id';
  static const String adminUnassignedDonations =
      '/admin/assignments/unassigned';
  static const String adminAssignments = '/admin/assignments';
  static String adminAssignPicker(String donationId) =>
      '/admin/donations/$donationId/assign-picker';
  static String adminReassignPicker(String assignmentId) =>
      '/admin/assignments/$assignmentId/reassign';
  static String adminCancelAssignment(String assignmentId) =>
      '/admin/assignments/$assignmentId/cancel';
  static const String adminDistributions = '/admin/distributions';
  static const String adminPayments = '/admin/payments';
  static const String adminRefunds = '/admin/refunds';
  static const String adminComplaints = '/admin/complaints';
  static String adminUpdateComplaint(String id) => '/admin/complaints/$id';
  static const String adminCategories = '/admin/categories';
  static String adminCategoryById(String id) => '/admin/categories/$id';
  static const String adminReports = '/admin/reports';
  static const String adminAuditLogs = '/admin/audit-logs';
  static const String adminSettings = '/admin/settings';

  // Notifications
  static const String notifications = '/notifications';
  static String markNotificationRead(String id) => '/notifications/$id/read';

  // Donations & Tracking
  static const String donations = '/donations';
  static const String myDonations = '/donations/my';
  static const String donationMoneyQr = '/donations/money-qr';
  static const String myDonationMoneyQr = '/donations/money-qr/my';
  static String donationDetails(String id) => '/donations/$id';
  static String donationTracking(String id) => '/donations/$id/tracking';
  static String verifyDonationPicker(String id) =>
      '/donations/$id/verify-picker';
  static String donationCancel(String id) => '/donations/$id/cancel';

  // Uploads & Certificates
  static const String uploads = '/uploads';
  static const String certificates = '/certificates';
  static String downloadCertificate(String id) => '/certificates/$id/download';
}
