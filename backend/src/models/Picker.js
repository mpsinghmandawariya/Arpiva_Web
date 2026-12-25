import mongoose from 'mongoose';

const pickerDocumentSchema = new mongoose.Schema(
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

const pickerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    addressLine: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'MORE_INFO_REQUIRED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    verifiedAt: { type: Date, default: null },
    documents: [pickerDocumentSchema],
  },
  { timestamps: true },
);

pickerSchema.index({ verificationStatus: 1, isActive: 1, isAvailable: 1 });
pickerSchema.index({ city: 1, verificationStatus: 1 });

export const Picker = mongoose.model('Picker', pickerSchema);
