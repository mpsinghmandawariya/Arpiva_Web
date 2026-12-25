import mongoose from 'mongoose';

const donationItemSchema = new mongoose.Schema({
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  categoryName: { type: String, required: true },
  itemName: { type: String, required: true },
  description: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  unit: { type: String, required: true },
  condition: { type: String, enum: ['NEW', 'GOOD', 'USABLE'], default: 'GOOD' },
});

const statusEventSchema = new mongoose.Schema(
  {
    previousStatus: { type: String, default: null },
    status: { type: String, required: true },
    actorRole: { type: String, default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    remarks: { type: String, default: '' },
  },
  { timestamps: true },
);

const assignmentSchema = new mongoose.Schema(
  {
    pickerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Picker', required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: [
        'ASSIGNED',
        'ACCEPTED',
        'ARRIVED_PICKUP',
        'PICKED_UP',
        'IN_TRANSIT',
        'ARRIVED_DELIVERY',
        'DELIVERED',
        'CANCELLED',
        'FAILED',
      ],
      default: 'ASSIGNED',
    },
    cancelReason: { type: String, default: null },
    notes: { type: String, default: null },
    assignedAt: { type: Date, default: Date.now },
    cancelledAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    pickupJob: {
      confirmedAt: Date,
      arrivedPickupAt: Date,
      pickupProofFileId: { type: mongoose.Schema.Types.ObjectId, ref: 'UploadFile', default: null },
      pickedUpAt: Date,
      inTransitAt: Date,
      arrivedDeliveryAt: Date,
      deliveryProofFileId: { type: mongoose.Schema.Types.ObjectId, ref: 'UploadFile', default: null },
      deliveredAt: Date,
      ngoReceiptConfirmedAt: Date,
      failureReason: String,
      pickupNotes: String,
      deliveryNotes: String,
    },
  },
  { timestamps: true },
);

const distributionSchema = new mongoose.Schema(
  {
    donationItemId: { type: mongoose.Schema.Types.ObjectId },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    itemName: { type: String, required: true },
    distributedQuantity: { type: Number, required: true, min: 1 },
    remainingQuantity: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true },
    beneficiaryCount: { type: Number, default: null },
    beneficiarySummary: { type: String, default: '' },
    distributionDate: { type: Date, required: true },
    remarks: { type: String, default: '' },
    proofFileId: { type: mongoose.Schema.Types.ObjectId, ref: 'UploadFile', default: null },
  },
  { timestamps: true },
);

const donationSchema = new mongoose.Schema(
  {
    donationCode: { type: String, required: true, unique: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ngoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ngo', required: true, index: true },
    pickupAddress: {
      addressLine: { type: String, required: true },
      landmark: { type: String, default: '' },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      contactNumber: { type: String, default: '' },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
    },
    distanceKm: { type: Number, default: null },
    description: { type: String, default: '' },
    pickupDate: { type: Date, required: true },
    pickupTimeSlot: { type: String, required: true },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'PENDING',
        'ACCEPTED',
        'PICKER_ASSIGNED',
        'PICKED_UP',
        'IN_TRANSIT',
        'DELIVERED',
        'RECEIPT_CONFIRMED',
        'DISTRIBUTED',
        'COMPLETED',
        'REJECTED',
        'CANCELLED',
        'FAILED_PICKUP',
      ],
      default: 'PENDING',
      index: true,
    },
    idempotencyKey: { type: String, default: null },
    items: [donationItemSchema],
    evidenceFileIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'UploadFile' }],
    statusEvents: [statusEventSchema],
    assignments: [assignmentSchema],
    distributions: [distributionSchema],
  },
  { timestamps: true },
);

donationSchema.index(
  { donorId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
donationSchema.index({ donorId: 1, createdAt: -1 });
donationSchema.index({ ngoId: 1, status: 1, createdAt: -1 });
donationSchema.index({ status: 1, createdAt: -1 });
donationSchema.index({ 'assignments.pickerId': 1, 'assignments.status': 1 });
donationSchema.index({ 'items.categoryName': 1 });

export const Donation = mongoose.model('Donation', donationSchema);
