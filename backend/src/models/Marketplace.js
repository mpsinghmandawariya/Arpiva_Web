import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    categoryName: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    unit: { type: String, required: true, default: 'kit' },
    priceInr: { type: Number, required: true, min: 1 },
    imageUrl: { type: String, default: null },
    iconKey: { type: String, default: 'package' },
    tag: { type: String, default: '' },
    stockQty: { type: Number, default: 200, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  categoryName: { type: String, required: true },
  unit: { type: String, required: true },
  unitPriceInr: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  lineTotalInr: { type: Number, required: true },
  requirementDriveId: { type: mongoose.Schema.Types.ObjectId, default: null },
});

const orderEventSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    actorRole: { type: String, default: 'SYSTEM' },
    remarks: { type: String, default: '' },
  },
  { timestamps: true },
);

const marketplaceOrderSchema = new mongoose.Schema(
  {
    orderCode: { type: String, required: true, unique: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ngoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ngo', required: true, index: true },
    items: [orderItemSchema],
    totalAmountInr: { type: Number, required: true, min: 1 },
    paymentMethod: { type: String, enum: ['UPI_QR', 'CHECKOUT_SIMULATED'], default: 'CHECKOUT_SIMULATED' },
    upiIdUsed: { type: String, default: null },
    upiUri: { type: String, default: null },
    paymentReference: { type: String, required: true },
    donorNote: { type: String, default: '' },
    status: {
      type: String,
      enum: ['ORDERED', 'DISPATCHED_TO_NGO', 'DELIVERED_TO_NGO', 'RECEIVED_BY_NGO', 'CANCELLED'],
      default: 'ORDERED',
      index: true,
    },
    statusEvents: [orderEventSchema],
  },
  { timestamps: true },
);

productSchema.index({ isActive: 1, categoryName: 1, name: 1 });
marketplaceOrderSchema.index({ donorId: 1, createdAt: -1 });
marketplaceOrderSchema.index({ ngoId: 1, status: 1, createdAt: -1 });
marketplaceOrderSchema.index({ status: 1, createdAt: -1 });

export const Product = mongoose.model('Product', productSchema);
export const MarketplaceOrder = mongoose.model('MarketplaceOrder', marketplaceOrderSchema);
