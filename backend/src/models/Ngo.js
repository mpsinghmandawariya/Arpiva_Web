import mongoose from 'mongoose';

const ngoDocumentSchema = new mongoose.Schema(
  {
    documentType: { type: String, required: true },
    filePath: { type: String, required: true },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'MORE_INFO_REQUIRED', 'REJECTED'],
      default: 'PENDING',
    },
  },
  { timestamps: true },
);

const requirementItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  categoryName: { type: String, required: true },
  itemName: { type: String, required: true },
  requiredQuantity: { type: Number, required: true, min: 1 },
  receivedQuantity: { type: Number, default: 0, min: 0 },
  unit: { type: String, required: true },
  unitPriceInr: { type: Number, default: null },
});

const ngoRequirementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    status: { type: String, enum: ['ACTIVE', 'CLOSED'], default: 'ACTIVE' },
    requiredBy: { type: Date, default: null },
    items: [requirementItemSchema],
  },
  { timestamps: true },
);

const ngoSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    organizationName: { type: String, required: true, trim: true },
    registrationNumber: { type: String, trim: true, default: '' },
    organizationType: { type: String, trim: true, default: '' },
    description: { type: String, required: true },
    location: { type: String, required: true },
    addressText: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    contactPerson: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    website: { type: String, default: '' },
    imageUrl: { type: String, default: null },
    upiId: { type: String, default: null },
    upiMerchantName: { type: String, default: null },
    acceptedCategories: [{ type: String }],
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'MORE_INFO_REQUIRED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    infoRequestReason: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    verifiedAt: { type: Date, default: null },
    documents: [ngoDocumentSchema],
    requirements: [ngoRequirementSchema],
  },
  { timestamps: true },
);

ngoSchema.index({ isActive: 1, verificationStatus: 1, organizationName: 1 });
ngoSchema.index({ acceptedCategories: 1, isActive: 1, verificationStatus: 1 });
ngoSchema.index({ latitude: 1, longitude: 1 });
ngoSchema.index({ createdAt: -1 });

export const Ngo = mongoose.model('Ngo', ngoSchema);
