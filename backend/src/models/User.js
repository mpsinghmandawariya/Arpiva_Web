import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    addressLine: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    contactNumber: { type: String, trim: true, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, unique: true, sparse: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['DONOR', 'NGO', 'PICKER', 'ADMIN'],
      default: 'DONOR',
      index: true,
    },
    active: { type: Boolean, default: true },
    suspensionReason: { type: String, default: null },
    suspendedAt: { type: Date, default: null },
    emailVerified: { type: Boolean, default: false },
    profile: {
      profileImage: { type: String, default: null },
      city: { type: String, default: '' },
      village: { type: String, default: '' },
      pincode: { type: String, default: '' },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      bloodGroup: { type: String, default: '' },
      language: { type: String, default: 'English' },
      about: { type: String, default: '' },
    },
    addresses: [addressSchema],
  },
  { timestamps: true },
);

userSchema.index({ role: 1, active: 1, createdAt: -1 });
userSchema.index({ createdAt: -1 });

export const User = mongoose.model('User', userSchema);
