import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { Donation } from '../models/Donation.js';
import { Complaint, Notification, SystemSetting, UploadFile } from '../models/Misc.js';
import { MoneyDonation } from '../models/MoneyDonation.js';
import { Ngo } from '../models/Ngo.js';
import { User } from '../models/User.js';
import { MAX_DONATION_RADIUS_KM, haversineDistanceKm, parseLatLngPair } from '../utils/geo.js';
import { serializeDonation } from '../utils/serializeDonation.js';
import { MAX_UPLOAD_SIZE_BYTES, resolveStoragePath, saveValidatedFile } from '../utils/storage.js';

const router = Router();
const upload = multer({ limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 } });

const ALLOWED_EVIDENCE_TYPES = ['ITEM_PHOTO', 'PICKUP_PROOF', 'DELIVERY_PROOF', 'DISTRIBUTION_PROOF'];

function normalizeAndValidateItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('At least one donation item is required.');
    err.statusCode = 400;
    throw err;
  }
  return items.map((i) => {
    const itemName = String(i?.itemName ?? '').trim();
    if (!itemName) {
      const err = new Error('Every donation item must include an itemName.');
      err.statusCode = 400;
      throw err;
    }
    const qty = Number(i?.quantity);
    if (!Number.isFinite(qty) || qty < 1) {
      const err = new Error('Every donation item quantity must be at least 1.');
      err.statusCode = 400;
      throw err;
    }
    return {
      categoryName: String(i?.categoryName || 'General'),
      itemName,
      description: String(i?.description ?? '').trim(),
      quantity: Math.floor(qty),
      unit: String(i?.unit || 'pieces').trim(),
      condition: ['NEW', 'GOOD', 'USABLE'].includes(i?.condition) ? i.condition : 'GOOD',
    };
  });
}

router.post('/uploads', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    const requestedType = String(req.body?.evidenceType || req.query?.evidenceType || 'ITEM_PHOTO').toUpperCase();
    const evidenceType = ALLOWED_EVIDENCE_TYPES.includes(requestedType) ? requestedType : 'ITEM_PHOTO';
    const stored = await saveValidatedFile(req.file, 'donations', false);
    const record = await UploadFile.create({
      uploadedBy: req.user.id,
      evidenceType,
      ...stored,
    });
    return res.status(201).json({
      id: record._id.toString(),
      evidenceType: record.evidenceType,
      originalFilename: record.originalFilename,
      mimeType: record.mimeType,
      url: `/api/v1/uploads/${record._id.toString()}`,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/uploads/:id', requireAuth, async (req, res, next) => {
  try {
    const record = await UploadFile.findById(req.params.id);
    if (!record) return res.status(404).json({ statusCode: 404, message: 'Uploaded file not found.' });
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.sendFile(resolveStoragePath(record.filePath));
  } catch (err) {
    return next(err);
  }
});

router.post('/donations/money-qr', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const { ngoId, amountInr, donorNote } = req.body ?? {};
    const ngo = await Ngo.findById(ngoId);
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'Selected NGO must be active and verified.' });
    }
    const upiId = (ngo.upiId || '').trim();
    if (!upiId) {
      return res.status(400).json({ statusCode: 400, message: 'This NGO does not have an admin-configured UPI ID yet.' });
    }
    const setting = await SystemSetting.findOne({ key: 'default' });
    const minInr = setting?.minMoneyDonationInr ?? 1;
    const maxInr = setting?.maxMoneyDonationInr ?? 100000;
    const amt = Number(amountInr);
    if (!Number.isFinite(amt) || amt < minInr || amt > maxInr) {
      return res.status(400).json({ statusCode: 400, message: `Amount must be between INR ${minInr} and INR ${maxInr}.` });
    }
    const merchantName = (ngo.upiMerchantName || ngo.organizationName).slice(0, 80);
    const referenceCode = `MNY-${randomBytes(4).toString('hex').toUpperCase()}`;
    const note = String(donorNote || `ARPIVA-${referenceCode}`).trim();
    const params = new URLSearchParams({
      pa: upiId,
      pn: merchantName,
      am: `${amt}.00`,
      cu: 'INR',
      tn: note,
    });
    const upiUri = `upi://pay?${params.toString()}`;
    const record = await MoneyDonation.create({
      referenceCode,
      donorId: req.user.id,
      ngoId: ngo._id,
      amountInr: amt,
      upiIdUsed: upiId,
      upiMerchantName: merchantName,
      upiUri,
      donorNote: donorNote ? String(donorNote).trim() : null,
    });
    await Notification.create({
      userId: ngo.userId,
      title: 'Money QR Intent Logged',
      message: `A donor generated a UPI QR intent (${record.referenceCode}) for INR ${amt}.`,
      type: 'MONEY_QR_INTENT',
      referenceId: record._id.toString(),
    });
    return res.status(201).json({
      ...record.toObject(),
      id: record._id.toString(),
      ngo: { id: ngo._id.toString(), organizationName: ngo.organizationName, location: ngo.location },
      disclaimer:
        'Scanning or initiating a UPI transfer does not automatically verify payment on ARPIVA. No automated payment receipt is issued.',
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/donations/money-qr/my', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const records = await MoneyDonation.find({ donorId: req.user.id })
      .populate('ngoId', 'organizationName location')
      .sort({ createdAt: -1 })
      .limit(30);
    return res.json(
      records.map((r) => ({
        ...r.toObject(),
        id: r._id.toString(),
        ngo: r.ngoId ? { id: r.ngoId._id.toString(), organizationName: r.ngoId.organizationName } : null,
      })),
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/donations', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const { ngoId, addressId, description, pickupDate, pickupTimeSlot, items, evidenceFileIds } = req.body ?? {};
    const ngo = await Ngo.findById(ngoId);
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'Selected NGO is not verified or active.' });
    }
    const user = await User.findById(req.user.id);
    const addr = user?.addresses?.id(addressId);
    if (!addr) {
      return res.status(404).json({ statusCode: 404, message: 'Pickup address not found.' });
    }
    let donorCoords = parseLatLngPair(addr.latitude, addr.longitude);
    if (!donorCoords.valid) donorCoords = parseLatLngPair(req.body?.donorLatitude, req.body?.donorLongitude);
    if (!donorCoords.valid) donorCoords = parseLatLngPair(user?.profile?.latitude, user?.profile?.longitude);
    if (!donorCoords.valid) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Pickup location coordinates (latitude and longitude) are required to donate items within 50 km.',
      });
    }
    const ngoCoords = parseLatLngPair(ngo.latitude, ngo.longitude);
    if (!ngoCoords.valid) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Selected NGO has not set its service location coordinates yet.',
      });
    }
    const distanceKm = haversineDistanceKm(donorCoords.lat, donorCoords.lng, ngoCoords.lat, ngoCoords.lng);
    if (distanceKm > MAX_DONATION_RADIUS_KM) {
      return res.status(400).json({
        statusCode: 400,
        message: `Item donations are allowed only within ${MAX_DONATION_RADIUS_KM} km. ${ngo.organizationName} is ${distanceKm} km away from your pickup location.`,
      });
    }
    const normalizedItems = normalizeAndValidateItems(items);
    const dt = new Date(pickupDate);
    if (Number.isNaN(dt.getTime())) {
      return res.status(400).json({ statusCode: 400, message: 'Invalid pickup date.' });
    }
    const ownedFileIds =
      Array.isArray(evidenceFileIds) && evidenceFileIds.length > 0
        ? (await UploadFile.find({ _id: { $in: evidenceFileIds }, uploadedBy: req.user.id }).select('_id')).map((f) => f._id)
        : [];
    const code = `ARP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const donation = await Donation.create({
      donationCode: code,
      donorId: req.user.id,
      ngoId: ngo._id,
      pickupAddress: {
        addressLine: addr.addressLine,
        landmark: addr.landmark,
        city: addr.city,
        state: addr.state,
        pincode: addr.pincode,
        contactNumber: addr.contactNumber || user.mobile || '',
        latitude: donorCoords.lat,
        longitude: donorCoords.lng,
      },
      distanceKm,
      description: String(description ?? '').trim(),
      pickupDate: dt,
      pickupTimeSlot: String(pickupTimeSlot ?? '10:00 AM - 12:00 PM').trim(),
      status: 'PENDING',
      items: normalizedItems,
      evidenceFileIds: ownedFileIds,
      statusEvents: [
        {
          status: 'PENDING',
          actorRole: 'DONOR',
          updatedBy: req.user.id,
          remarks: 'Donation submitted by donor and awaiting NGO review.',
        },
      ],
    });
    if (ownedFileIds.length > 0) {
      await UploadFile.updateMany(
        { _id: { $in: ownedFileIds }, uploadedBy: req.user.id },
        { donationId: donation._id },
      );
    }
    await Notification.create({
      userId: ngo.userId,
      title: 'New Donation Submitted',
      message: `Donation ${donation.donationCode} is awaiting your NGO review.`,
      type: 'DONATION_SUBMITTED',
      referenceId: donation._id.toString(),
    });
    const populated = await Donation.findById(donation._id)
      .populate('ngoId', 'organizationName location')
      .populate('evidenceFileIds');
    return res.status(201).json(serializeDonation(populated));
  } catch (err) {
    return next(err);
  }
});

router.get('/donations', requireAuth, async (req, res, next) => {
  try {
    const donations = await Donation.find({ donorId: req.user.id })
      .populate('ngoId', 'organizationName location addressText contactPhone')
      .populate('evidenceFileIds')
      .populate('assignments.pickerId', 'fullName mobile city verificationStatus')
      .sort({ createdAt: -1 });
    return res.json(donations.map(serializeDonation));
  } catch (err) {
    return next(err);
  }
});

router.get('/donations/:id', requireAuth, async (req, res, next) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate('ngoId', 'organizationName location addressText contactPhone')
      .populate('evidenceFileIds')
      .populate('assignments.pickerId', 'fullName mobile city verificationStatus');
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Donation not found.' });
    if (donation.donorId.toString() !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ statusCode: 403, message: 'Forbidden.' });
    }
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.patch('/donations/:id', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const donation = await Donation.findOne({ _id: req.params.id, donorId: req.user.id });
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Donation not found.' });
    if (donation.status !== 'PENDING') {
      return res.status(400).json({ statusCode: 400, message: 'Only pending donations can be edited.' });
    }
    const { description, pickupDate, pickupTimeSlot, items } = req.body ?? {};
    if (description !== undefined) donation.description = String(description).trim();
    if (pickupTimeSlot !== undefined) donation.pickupTimeSlot = String(pickupTimeSlot).trim();
    if (pickupDate !== undefined) {
      const dt = new Date(pickupDate);
      if (Number.isNaN(dt.getTime())) {
        return res.status(400).json({ statusCode: 400, message: 'Invalid pickup date.' });
      }
      donation.pickupDate = dt;
    }
    if (items !== undefined) {
      donation.items = normalizeAndValidateItems(items);
    }
    await donation.save();
    const populated = await Donation.findById(donation._id)
      .populate('ngoId', 'organizationName location')
      .populate('evidenceFileIds');
    return res.json(serializeDonation(populated));
  } catch (err) {
    return next(err);
  }
});

router.get('/donations/:id/tracking', requireAuth, async (req, res, next) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate('ngoId', 'organizationName location addressText contactPhone')
      .populate('donorId', 'fullName mobile')
      .populate('evidenceFileIds')
      .populate('assignments.pickerId', 'fullName mobile city verificationStatus');
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Donation not found.' });
    if (donation.donorId?._id?.toString() !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ statusCode: 403, message: 'Forbidden.' });
    }
    const serialized = serializeDonation(donation);
    return res.json({
      id: serialized.id,
      donationCode: serialized.donationCode,
      status: serialized.status,
      createdAt: serialized.createdAt,
      pickupDate: serialized.pickupDate,
      pickupTimeSlot: serialized.pickupTimeSlot,
      ngo: serialized.ngoId,
      donor: serialized.donorId,
      items: serialized.items,
      pickupAddress: serialized.pickupAddress,
      activeAssignment: serialized.activeAssignment,
      statusEvents: serialized.statusEvents,
      itemPhotos: serialized.itemPhotos,
      pickupProofPhotos: serialized.pickupProofPhotos,
      deliveryProofPhotos: serialized.deliveryProofPhotos,
      distributionProofPhotos: serialized.distributionProofPhotos,
      distributions: serialized.distributions || [],
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/donations/:id', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const donation = await Donation.findOne({ _id: req.params.id, donorId: req.user.id });
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Donation not found.' });
    if (donation.status !== 'PENDING') {
      return res.status(400).json({ statusCode: 400, message: 'Only pending donations can be cancelled.' });
    }
    donation.status = 'CANCELLED';
    donation.statusEvents.push({
      previousStatus: 'PENDING',
      status: 'CANCELLED',
      actorRole: 'DONOR',
      updatedBy: req.user.id,
      remarks: 'Donation cancelled by donor while pending.',
    });
    await donation.save();
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/complaints', requireAuth, async (req, res, next) => {
  try {
    const { category, subject, description, donationId } = req.body ?? {};
    if (!category || !subject || !description) {
      return res.status(400).json({ statusCode: 400, message: 'category, subject, and description are required.' });
    }
    const code = `CMP-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const complaint = await Complaint.create({
      complaintCode: code,
      userId: req.user.id,
      donationId: donationId || null,
      category: String(category).trim(),
      subject: String(subject).trim(),
      description: String(description).trim(),
    });
    return res.status(201).json(complaint);
  } catch (err) {
    return next(err);
  }
});

router.get('/complaints/my', requireAuth, async (req, res, next) => {
  try {
    const list = await Complaint.find({ userId: req.user.id }).sort({ createdAt: -1 });
    return res.json(list);
  } catch (err) {
    return next(err);
  }
});

export default router;
