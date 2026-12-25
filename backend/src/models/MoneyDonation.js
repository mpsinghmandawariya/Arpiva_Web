import mongoose from 'mongoose';

const moneyDonationSchema = new mongoose.Schema(
  {
    referenceCode: { type: String, required: true, unique: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ngoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ngo', required: true, index: true },
    amountInr: { type: Number, required: true, min: 1 },
    upiIdUsed: { type: String, required: true },
    upiMerchantName: { type: String, required: true },
    upiUri: { type: String, required: true },
    status: { type: String, default: 'QR_GENERATED' },
    donorNote: { type: String, default: null },
  },
  { timestamps: true },
);

moneyDonationSchema.index({ donorId: 1, createdAt: -1 });
moneyDonationSchema.index({ ngoId: 1, createdAt: -1 });

export const MoneyDonation = mongoose.model('MoneyDonation', moneyDonationSchema);
