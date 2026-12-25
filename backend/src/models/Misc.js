import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    categoryName: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const complaintSchema = new mongoose.Schema(
  {
    complaintCode: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', default: null },
    category: { type: String, required: true },
    subject: { type: String, required: true },
    description: { type: String, required: true },
    status: {
      type: String,
      enum: ['OPEN', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
      index: true,
    },
    internalNotes: { type: String, default: null },
    resolutionNotes: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, required: true },
    referenceId: { type: String, default: null },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, default: null },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    details: { type: String, default: null },
  },
  { timestamps: true },
);

const systemSettingSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'default' },
    allowedUploadTypes: {
      type: [String],
      default: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    },
    maxUploadSizeMb: { type: Number, default: 5 },
    minMoneyDonationInr: { type: Number, default: 1 },
    maxMoneyDonationInr: { type: Number, default: 100000 },
    maintenanceMode: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

const refreshTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByTokenId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);

const passwordResetTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const uploadFileSchema = new mongoose.Schema(
  {
    donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', default: null },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    evidenceType: {
      type: String,
      enum: ['ITEM_PHOTO', 'PICKUP_PROOF', 'DELIVERY_PROOF', 'DISTRIBUTION_PROOF'],
      default: 'ITEM_PHOTO',
    },
    filePath: { type: String, required: true },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
  },
  { timestamps: true },
);

categorySchema.index({ isActive: 1, categoryName: 1 });
complaintSchema.index({ userId: 1, createdAt: -1 });
complaintSchema.index({ status: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });
refreshTokenSchema.index({ userId: 1, revokedAt: 1 });
refreshTokenSchema.index({ expiresAt: 1 });
passwordResetTokenSchema.index({ expiresAt: 1 });
uploadFileSchema.index({ uploadedBy: 1, createdAt: -1 });
uploadFileSchema.index({ donationId: 1 });

export const Category = mongoose.model('Category', categorySchema);
export const Complaint = mongoose.model('Complaint', complaintSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);
export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
export const PasswordResetToken = mongoose.model('PasswordResetToken', passwordResetTokenSchema);
export const UploadFile = mongoose.model('UploadFile', uploadFileSchema);
