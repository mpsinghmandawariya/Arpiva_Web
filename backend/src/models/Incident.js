import mongoose from 'mongoose';

const liveResponseSchema = new mongoose.Schema(
  {
    responderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    responderName: { type: String, required: true },
    responderRole: { type: String, default: 'RESPONDER' },
    status: {
      type: String,
      enum: ['REPORTED', 'RESPONDING', 'RELIEF_DISPATCHED', 'ON_SITE', 'RESOLVED'],
      default: 'RESPONDING',
    },
    message: { type: String, required: true, trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
  },
  { timestamps: true },
);

const incidentCampaignSchema = new mongoose.Schema(
  {
    campaignCode: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    incidentType: {
      type: String,
      enum: ['FLOOD', 'TRAIN_ACCIDENT', 'FIRE', 'NATURAL_DISASTER', 'MEDICAL_TRAGEDY', 'ANIMAL_WELFARE', 'OTHER'],
      default: 'OTHER',
      index: true,
    },
    urgency: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MODERATE'],
      default: 'HIGH',
    },
    location: { type: String, required: true, trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    responseStatus: {
      type: String,
      enum: ['REPORTED', 'RESPONDING', 'RELIEF_DISPATCHED', 'ON_SITE', 'RESOLVED'],
      default: 'REPORTED',
      index: true,
    },
    liveResponses: [liveResponseSchema],
    incidentDate: { type: Date, default: Date.now },
    affectedFamiliesCount: { type: Number, default: 1, min: 1 },
    beneficiarySummary: { type: String, required: true, trim: true },
    story: { type: String, required: true, trim: true },
    neededItemsSummary: { type: String, default: '' },
    photoUrl: { type: String, default: null },
    goalAmountInr: { type: Number, required: true, min: 100 },
    raisedAmountInr: { type: Number, default: 0, min: 0 },
    supportersCount: { type: Number, default: 0, min: 0 },
    upiId: { type: String, default: null },
    upiMerchantName: { type: String, default: null },
    managingNgoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ngo', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED', 'CLOSED'],
      default: 'PENDING',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const incidentContributionSchema = new mongoose.Schema(
  {
    contributionCode: { type: String, required: true, unique: true },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'IncidentCampaign', required: true, index: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amountInr: { type: Number, required: true, min: 1 },
    paymentMethod: { type: String, enum: ['UPI_QR', 'RELIEF_DIRECT'], default: 'RELIEF_DIRECT' },
    upiIdUsed: { type: String, default: null },
    upiUri: { type: String, default: null },
    donorDisplayName: { type: String, required: true },
    isAnonymous: { type: Boolean, default: false },
    message: { type: String, default: '' },
    status: { type: String, default: 'CONFIRMED' },
  },
  { timestamps: true },
);

incidentCampaignSchema.index({ isActive: 1, verificationStatus: 1, responseStatus: 1, createdAt: -1 });
incidentCampaignSchema.index({ managingNgoId: 1, createdAt: -1 });
incidentCampaignSchema.index({ latitude: 1, longitude: 1 });
incidentContributionSchema.index({ campaignId: 1, createdAt: -1 });
incidentContributionSchema.index({ donorId: 1, createdAt: -1 });

export const IncidentCampaign = mongoose.model('IncidentCampaign', incidentCampaignSchema);
export const IncidentContribution = mongoose.model('IncidentContribution', incidentContributionSchema);
