import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { MarketplaceOrder, Product } from '../models/Marketplace.js';
import { AuditLog, Notification } from '../models/Misc.js';
import { Ngo } from '../models/Ngo.js';
import { escapeRegex } from '../utils/regex.js';

const router = Router();

router.get('/products', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const safeSearch = search ? escapeRegex(search) : '';
    const category = String(req.query.category || '').trim();
    const onlyRequested = req.query.requested === 'true';

    const filter = {
      isActive: true,
      ...(category && category !== 'All' ? { categoryName: category } : {}),
      ...(safeSearch
        ? {
            $or: [
              { name: { $regex: safeSearch, $options: 'i' } },
              { description: { $regex: safeSearch, $options: 'i' } },
              { categoryName: { $regex: safeSearch, $options: 'i' } },
            ],
          }
        : {}),
    };

    const [products, verifiedNgos] = await Promise.all([
      Product.find(filter).sort({ createdAt: 1 }),
      Ngo.find({ isActive: true, verificationStatus: 'VERIFIED' }).select('organizationName location upiId requirements'),
    ]);

    const requestMap = new Map();
    for (const ngo of verifiedNgos) {
      for (const drive of ngo.requirements || []) {
        if (drive.status !== 'ACTIVE') continue;
        for (const item of drive.items || []) {
          if (!item.productId) continue;
          const pid = item.productId.toString();
          const list = requestMap.get(pid) || [];
          const remainingQuantity = Math.max(0, (item.requiredQuantity || 0) - (item.receivedQuantity || 0));
          if (remainingQuantity > 0) {
            list.push({
              ngoId: ngo._id.toString(),
              organizationName: ngo.organizationName,
              location: ngo.location,
              hasUpi: Boolean(ngo.upiId),
              requirementDriveId: drive._id.toString(),
              driveTitle: drive.title,
              requiredQuantity: item.requiredQuantity,
              receivedQuantity: item.receivedQuantity || 0,
              remainingQuantity,
            });
            requestMap.set(pid, list);
          }
        }
      }
    }

    let result = products.map((p) => {
      const obj = p.toObject();
      const pid = p._id.toString();
      const requestedByNgos = requestMap.get(pid) || [];
      return {
        ...obj,
        id: pid,
        requestedByNgos,
      };
    });

    if (onlyRequested) {
      result = result.filter((p) => p.requestedByNgos.length > 0);
    }

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/marketplace/orders', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const { ngoId, items, paymentMethod, donorNote } = req.body ?? {};
    const ngo = await Ngo.findById(ngoId);
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'Recipient NGO must be verified and active.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ statusCode: 400, message: 'At least one marketplace product is required.' });
    }

    const orderItems = [];
    const decremented = [];
    let totalAmountInr = 0;

    try {
      for (const raw of items) {
        const qty = Number(raw.quantity);
        if (!Number.isInteger(qty) || qty < 1) {
          const err = new Error('Each item quantity must be a positive whole number.');
          err.statusCode = 400;
          throw err;
        }
        const product = await Product.findOneAndUpdate(
          { _id: raw.productId, isActive: true, stockQty: { $gte: qty } },
          { $inc: { stockQty: -qty } },
          { new: false },
        );
        if (!product) {
          const exists = await Product.findOne({ _id: raw.productId, isActive: true });
          const err = new Error(
            exists
              ? `Insufficient stock for ${exists.name}. Available: ${exists.stockQty}`
              : 'One or more marketplace products were not found.',
          );
          err.statusCode = exists ? 400 : 404;
          throw err;
        }
        decremented.push({ productId: product._id, qty });
        const lineTotalInr = product.priceInr * qty;
        totalAmountInr += lineTotalInr;
        orderItems.push({
          productId: product._id,
          name: product.name,
          categoryName: product.categoryName,
          unit: product.unit,
          unitPriceInr: product.priceInr,
          quantity: qty,
          lineTotalInr,
          requirementDriveId: raw.requirementDriveId || null,
        });
      }
    } catch (stockErr) {
      for (const d of decremented) {
        await Product.updateOne({ _id: d.productId }, { $inc: { stockQty: d.qty } });
      }
      throw stockErr;
    }

    const orderCode = `MKT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const payRef = `PAY-${randomBytes(4).toString('hex').toUpperCase()}`;
    const chosenMethod = paymentMethod === 'UPI_QR' && ngo.upiId ? 'UPI_QR' : 'CHECKOUT_SIMULATED';

    let upiUri = null;
    if (chosenMethod === 'UPI_QR' && ngo.upiId) {
      const params = new URLSearchParams({
        pa: ngo.upiId,
        pn: (ngo.upiMerchantName || ngo.organizationName).slice(0, 80),
        am: `${totalAmountInr}.00`,
        cu: 'INR',
        tn: `ARPIVA-${orderCode}`,
      });
      upiUri = `upi://pay?${params.toString()}`;
    }

    const order = await MarketplaceOrder.create({
      orderCode,
      donorId: req.user.id,
      ngoId: ngo._id,
      items: orderItems,
      totalAmountInr,
      paymentMethod: chosenMethod,
      upiIdUsed: chosenMethod === 'UPI_QR' ? ngo.upiId : null,
      upiUri,
      paymentReference: payRef,
      donorNote: String(donorNote ?? '').trim(),
      status: 'ORDERED',
      statusEvents: [
        {
          status: 'ORDERED',
          actorRole: 'DONOR',
          remarks: `Marketplace donation ${orderCode} funded (INR ${totalAmountInr}). Awaiting supply dispatch to ${ngo.organizationName}.`,
        },
      ],
    });

    await Notification.create({
      userId: ngo.userId,
      title: 'Marketplace Supplies Donated!',
      message: `A donor purchased & donated ${orderItems.length} product line(s) worth INR ${totalAmountInr} (${orderCode}) for your NGO.`,
      type: 'MARKETPLACE_ORDER',
      referenceId: order._id.toString(),
    });

    const populated = await MarketplaceOrder.findById(order._id).populate('ngoId', 'organizationName location addressText');
    return res.status(201).json(populated);
  } catch (err) {
    return next(err);
  }
});

router.get('/marketplace/orders/my', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const orders = await MarketplaceOrder.find({ donorId: req.user.id })
      .populate('ngoId', 'organizationName location addressText')
      .sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    return next(err);
  }
});

// NGO: add Marketplace product directly to NGO Request / Wishlist
router.post('/ngos/requirements/from-marketplace', requireAuth, requireRoles('NGO'), async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });

    const { productId, requiredQuantity, driveTitle, description } = req.body ?? {};
    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) return res.status(404).json({ statusCode: 404, message: 'Marketplace product not found.' });

    const qty = Math.max(1, Number(requiredQuantity) || 10);
    const title = String(driveTitle || `Marketplace Supply Request: ${product.name}`).trim();

    let drive = (ngo.requirements || []).find((r) => r.status === 'ACTIVE' && r.title === 'Marketplace Wishlist');
    if (!drive && !req.body?.driveTitle) {
      ngo.requirements.push({
        title: 'Marketplace Wishlist',
        description: String(description || 'Essential Marketplace supplies requested by our NGO for donors to fund directly.').trim(),
        status: 'ACTIVE',
        items: [
          {
            productId: product._id,
            categoryName: product.categoryName,
            itemName: product.name,
            requiredQuantity: qty,
            receivedQuantity: 0,
            unit: product.unit,
            unitPriceInr: product.priceInr,
          },
        ],
      });
    } else if (drive && !req.body?.driveTitle) {
      const existingItem = (drive.items || []).find((it) => it.productId?.toString() === product._id.toString());
      if (existingItem) {
        existingItem.requiredQuantity += qty;
        existingItem.unitPriceInr = product.priceInr;
      } else {
        drive.items.push({
          productId: product._id,
          categoryName: product.categoryName,
          itemName: product.name,
          requiredQuantity: qty,
          receivedQuantity: 0,
          unit: product.unit,
          unitPriceInr: product.priceInr,
        });
      }
    } else {
      ngo.requirements.push({
        title,
        description: String(description || `Requesting ${qty} ${product.unit} of ${product.name}.`).trim(),
        status: 'ACTIVE',
        items: [
          {
            productId: product._id,
            categoryName: product.categoryName,
            itemName: product.name,
            requiredQuantity: qty,
            receivedQuantity: 0,
            unit: product.unit,
            unitPriceInr: product.priceInr,
          },
        ],
      });
    }

    await ngo.save();
    return res.status(201).json(ngo.requirements[ngo.requirements.length - 1]);
  } catch (err) {
    return next(err);
  }
});

// NGO: view incoming Marketplace Orders & confirm receipt
router.get('/ngos/me/marketplace-orders', requireAuth, requireRoles('NGO'), async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const orders = await MarketplaceOrder.find({ ngoId: ngo._id })
      .populate('donorId', 'fullName email')
      .sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    return next(err);
  }
});

router.post('/ngos/me/marketplace-orders/:orderId/confirm-delivery', requireAuth, requireRoles('NGO'), async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can confirm supply delivery.' });
    }
    const order = await MarketplaceOrder.findOne({ _id: req.params.orderId, ngoId: ngo._id });
    if (!order || !['ORDERED', 'DISPATCHED_TO_NGO', 'DELIVERED_TO_NGO'].includes(order.status)) {
      return res.status(400).json({ statusCode: 400, message: 'Marketplace order cannot be confirmed in current status.' });
    }

    order.status = 'RECEIVED_BY_NGO';
    order.statusEvents.push({
      status: 'RECEIVED_BY_NGO',
      actorRole: 'NGO',
      remarks: `${ngo.organizationName} confirmed delivery receipt of Marketplace supplies.`,
    });
    await order.save();

    // Update NGO requirement progress if any matching productId exists in active drives
    let touched = false;
    for (const oi of order.items || []) {
      for (const drive of ngo.requirements || []) {
        if (drive.status !== 'ACTIVE') continue;
        for (const reqItem of drive.items || []) {
          if (reqItem.productId && reqItem.productId.toString() === oi.productId.toString()) {
            reqItem.receivedQuantity = (reqItem.receivedQuantity || 0) + oi.quantity;
            touched = true;
          }
        }
      }
    }
    if (touched) await ngo.save();

    await Notification.create({
      userId: order.donorId,
      title: 'Marketplace Supplies Delivered!',
      message: `${ngo.organizationName} confirmed receiving your Marketplace order ${order.orderCode}.`,
      type: 'MARKETPLACE_DELIVERED',
      referenceId: order._id.toString(),
    });

    return res.json(order);
  } catch (err) {
    return next(err);
  }
});

// Admin: manage Marketplace catalog & order fulfillment
router.get('/admin/products', requireAuth, requireRoles('ADMIN'), async (_req, res, next) => {
  try {
    return res.json(await Product.find().sort({ createdAt: -1 }));
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/products', requireAuth, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { name, categoryName, description, unit, priceInr, imageUrl, iconKey, tag, stockQty } = req.body ?? {};
    if (!name || !categoryName || !priceInr) {
      return res.status(400).json({ statusCode: 400, message: 'name, categoryName, and priceInr are required.' });
    }
    const sku = `SKU-${randomBytes(3).toString('hex').toUpperCase()}`;
    const product = await Product.create({
      sku,
      name: String(name).trim(),
      categoryName: String(categoryName).trim(),
      description: String(description ?? '').trim(),
      unit: String(unit || 'kit').trim(),
      priceInr: Math.max(1, Number(priceInr)),
      imageUrl: imageUrl || null,
      iconKey: iconKey || 'package',
      tag: String(tag ?? '').trim(),
      stockQty: Math.max(0, Number(stockQty ?? 100)),
      isActive: true,
    });
    return res.status(201).json(product);
  } catch (err) {
    return next(err);
  }
});

router.patch('/admin/products/:id', requireAuth, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const updates = {};
    for (const f of ['name', 'categoryName', 'description', 'unit', 'tag', 'imageUrl', 'iconKey']) {
      if (req.body?.[f] !== undefined) updates[f] = req.body[f];
    }
    if (req.body?.priceInr !== undefined) updates.priceInr = Math.max(1, Number(req.body.priceInr));
    if (req.body?.stockQty !== undefined) updates.stockQty = Math.max(0, Number(req.body.stockQty));
    if (req.body?.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
    const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!product) return res.status(404).json({ statusCode: 404, message: 'Product not found.' });
    return res.json(product);
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/marketplace-orders', requireAuth, requireRoles('ADMIN'), async (_req, res, next) => {
  try {
    const orders = await MarketplaceOrder.find()
      .populate('donorId', 'fullName email')
      .populate('ngoId', 'organizationName location')
      .sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/marketplace-orders/:orderId/status', requireAuth, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const nextStatus = req.body?.status;
    if (!['DISPATCHED_TO_NGO', 'DELIVERED_TO_NGO', 'CANCELLED'].includes(nextStatus)) {
      return res.status(400).json({ statusCode: 400, message: 'Invalid order transition status.' });
    }
    const order = await MarketplaceOrder.findById(req.params.orderId).populate('ngoId', 'userId organizationName');
    if (!order) return res.status(404).json({ statusCode: 404, message: 'Order not found.' });
    order.status = nextStatus;
    order.statusEvents.push({
      status: nextStatus,
      actorRole: 'ADMIN',
      remarks: String(req.body?.remarks || `Order updated to ${nextStatus} by Admin.`),
    });
    await order.save();

    await Promise.all([
      AuditLog.create({
        actorId: req.user.id,
        actorRole: 'ADMIN',
        action: `MARKETPLACE_${nextStatus}`,
        entityType: 'MARKETPLACE_ORDER',
        entityId: order._id.toString(),
      }),
      Notification.create({
        userId: order.donorId,
        title: `Marketplace Order ${order.orderCode}`,
        message: `Your supply order for ${order.ngoId?.organizationName} is now ${nextStatus.replace(/_/g, ' ')}.`,
        type: 'MARKETPLACE_UPDATE',
        referenceId: order._id.toString(),
      }),
    ]);
    return res.json(order);
  } catch (err) {
    return next(err);
  }
});

export default router;
