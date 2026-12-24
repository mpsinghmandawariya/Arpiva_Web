import argon2 from 'argon2';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { Donation } from '../models/Donation.js';
import { AuditLog, Notification, UploadFile } from '../models/Misc.js';
import { MoneyDonation } from '../models/MoneyDonation.js';
import { Ngo } from '../models/Ngo.js';
import { Picker } from '../models/Picker.js';
import { User } from '../models/User.js';
import { serializeDonation } from '../utils/serializeDonation.js';
import { parseLatLngPair } from '../utils/geo.js';
import { MAX_UPLOAD_SIZE_BYTES, resolveStoragePath, saveValidatedFile } from '../utils/storage.js';

const router = Router();
const upload = multer({ limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 } });

router.use(requireAuth, requireRoles('NGO'));

function serializeNgo(ngoDoc) {
  const obj = typeof ngoDoc.toObject === 'function' ? ngoDoc.toObject() : { ...ngoDoc };
  return {
    ...obj,
    id: obj._id.toString(),
    isVerified: obj.verificationStatus === 'VERIFIED',
    documents: (obj.documents || []).map((d) => ({
      ...d,
      id: d._id.toString(),
      url: `/api/v1/ngos/me/documents/${d._id.toString()}`,
    })),
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const existing = await Ngo.findOne({ userId: req.user.id });
    if (existing) return res.status(409).json({ statusCode: 409, message: 'NGO profile already exists.' });
    const {
      organizationName,
      registrationNumber,
      organizationType,
      description,
      location,
      addressText,
      city,
      state,
      pincode,
      latitude,
      longitude,
      contactPerson,
      contactEmail,
      contactPhone,
      website,
      acceptedCategories,
    } = req.body ?? {};
    if (!organizationName || !description || !location) {
      return res.status(400).json({ statusCode: 400, message: 'organizationName, description, and location are required.' });
    }
    const coords = parseLatLngPair(latitude, longitude);
    if (!coords.valid) {
      return res.status(400).json({
        statusCode: 400,
        message: 'NGO service latitude (-90 to 90) and longitude (-180 to 180) are required so donors within 50 km can find you.',
      });
    }
    const ngo = await Ngo.create({
      userId: req.user.id,
      organizationName: String(organizationName).trim(),
      registrationNumber: String(registrationNumber ?? '').trim(),
      organizationType: String(organizationType ?? '').trim(),
      description: String(description).trim(),
      location: String(location).trim(),
      addressText: String(addressText ?? '').trim(),
      city: String(city ?? '').trim(),
      state: String(state ?? '').trim(),
      pincode: String(pincode ?? '').trim(),
      latitude: coords.lat,
      longitude: coords.lng,
      contactPerson: String(contactPerson ?? '').trim(),
      contactEmail: String(contactEmail ?? '').trim(),
      contactPhone: String(contactPhone ?? '').trim(),
      website: String(website ?? '').trim(),
      acceptedCategories: Array.isArray(acceptedCategories) && acceptedCategories.length > 0 ? acceptedCategories : ['Clothes', 'Books'],
    });
    return res.status(201).json(serializeNgo(ngo));
  } catch (err) {
    return next(err);
  }
});

router.get('/me', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    return res.json(serializeNgo(ngo));
  } catch (err) {
    return next(err);
  }
});

router.patch('/me', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const fields = [
      'organizationName', 'registrationNumber', 'organizationType', 'description',
      'location', 'addressText', 'city', 'state', 'pincode',
      'contactPerson', 'contactEmail', 'contactPhone', 'website', 'acceptedCategories',
    ];
    for (const f of fields) {
      if (req.body?.[f] !== undefined) ngo[f] = req.body[f];
    }
    if (req.body?.latitude !== undefined || req.body?.longitude !== undefined) {
      const coords = parseLatLngPair(req.body?.latitude, req.body?.longitude);
      if (!coords.valid) {
        return res.status(400).json({
          statusCode: 400,
          message: 'Both valid latitude (-90 to 90) and longitude (-180 to 180) are required.',
        });
      }
      ngo.latitude = coords.lat;
      ngo.longitude = coords.lng;
    }
    await ngo.save();
    return res.json(serializeNgo(ngo));
  } catch (err) {
    return next(err);
  }
});

router.post('/me/logo', upload.single('file'), async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'Register NGO profile first.' });
    const stored = await saveValidatedFile(req.file, 'ngo-logos', false);
    ngo.documents.push({ documentType: 'ORGANIZATION_LOGO', ...stored, verificationStatus: ngo.verificationStatus });
    ngo.imageUrl = `/api/v1/ngos/${ngo._id.toString()}/logo?v=${Date.now()}`;
    await ngo.save();
    return res.status(201).json({ imageUrl: ngo.imageUrl });
  } catch (err) {
    return next(err);
  }
});

router.post('/me/documents', upload.single('file'), async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'Register NGO profile first.' });
    const docType = String(req.body?.documentType || 'REGISTRATION_CERTIFICATE').trim();
    if (docType.toUpperCase() === 'ORGANIZATION_LOGO') {
      return res.status(400).json({ statusCode: 400, message: 'Use /ngos/me/logo for organization logos.' });
    }
    const stored = await saveValidatedFile(req.file, 'ngo-documents', true);
    ngo.documents.push({ documentType: docType, ...stored });
    await ngo.save();
    const added = ngo.documents[ngo.documents.length - 1];
    return res.status(201).json({
      ...added.toObject(),
      id: added._id.toString(),
      url: `/api/v1/ngos/me/documents/${added._id.toString()}`,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me/documents/:docId', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    const doc = ngo?.documents?.id(req.params.docId);
    if (!doc) return res.status(404).json({ statusCode: 404, message: 'Document not found.' });
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(resolveStoragePath(doc.filePath));
  } catch (err) {
    return next(err);
  }
});

router.get('/requirements', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    return res.json([...(ngo.requirements || [])].reverse());
  } catch (err) {
    return next(err);
  }
});

router.post('/requirements', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const { title, description, requiredBy, items } = req.body ?? {};
    if (!title || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ statusCode: 400, message: 'title and at least one required item are required.' });
    }
    ngo.requirements.push({
      title: String(title).trim(),
      description: String(description ?? '').trim(),
      requiredBy: requiredBy ? new Date(requiredBy) : null,
      status: 'ACTIVE',
      items: items.map((i) => ({
        productId: i.productId || null,
        categoryName: String(i.categoryName || 'General').trim(),
        itemName: String(i.itemName).trim(),
        requiredQuantity: Math.max(1, Number(i.requiredQuantity) || 1),
        receivedQuantity: Math.max(0, Number(i.receivedQuantity) || 0),
        unit: String(i.unit || 'pieces').trim(),
        unitPriceInr: i.unitPriceInr ? Number(i.unitPriceInr) : null,
      })),
    });
    await ngo.save();
    return res.status(201).json(ngo.requirements[ngo.requirements.length - 1]);
  } catch (err) {
    return next(err);
  }
});

router.patch('/requirements/:reqId', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const target = ngo.requirements.id(req.params.reqId);
    if (!target) return res.status(404).json({ statusCode: 404, message: 'Requirement not found.' });
    if (req.body?.status && ['ACTIVE', 'CLOSED'].includes(req.body.status)) {
      target.status = req.body.status;
    }
    if (req.body?.title !== undefined) target.title = String(req.body.title).trim();
    if (req.body?.description !== undefined) target.description = String(req.body.description).trim();
    if (Array.isArray(req.body?.items)) {
      for (const patchItem of req.body.items) {
        const found = target.items.id(patchItem._id);
        if (found && patchItem.receivedQuantity !== undefined) {
          found.receivedQuantity = Math.max(0, Number(patchItem.receivedQuantity) || 0);
        }
      }
    }
    await ngo.save();
    return res.json(target);
  } catch (err) {
    return next(err);
  }
});

router.get('/me/dashboard', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const donations = await Donation.find({ ngoId: ngo._id }).select('status');
    const counts = {
      pending: 0,
      accepted: 0,
      inProgress: 0,
      delivered: 0,
      completed: 0,
      rejectedOrCancelled: 0,
      total: donations.length,
      activeRequirements: (ngo.requirements || []).filter((r) => r.status === 'ACTIVE').length,
    };
    for (const d of donations) {
      if (d.status === 'PENDING') counts.pending++;
      else if (d.status === 'ACCEPTED') counts.accepted++;
      else if (['PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(d.status)) counts.inProgress++;
      else if (['DELIVERED', 'RECEIPT_CONFIRMED', 'DISTRIBUTED'].includes(d.status)) counts.delivered++;
      else if (d.status === 'COMPLETED') counts.completed++;
      else counts.rejectedOrCancelled++;
    }
    return res.json(counts);
  } catch (err) {
    return next(err);
  }
});

router.get('/me/donations', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const donations = await Donation.find({ ngoId: ngo._id })
      .populate('donorId', 'fullName email mobile')
      .populate('evidenceFileIds')
      .populate('assignments.pickerId', 'fullName mobile city verificationStatus')
      .sort({ createdAt: -1 });
    return res.json(donations.map(serializeDonation));
  } catch (err) {
    return next(err);
  }
});

router.post('/me/donations/:id/accept', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can accept donations.' });
    }
    const donation = await Donation.findOneAndUpdate(
      { _id: req.params.id, ngoId: ngo._id, status: 'PENDING' },
      {
        $set: { status: 'ACCEPTED' },
        $push: {
          statusEvents: {
            previousStatus: 'PENDING',
            status: 'ACCEPTED',
            actorRole: 'NGO',
            updatedBy: req.user.id,
            remarks: String(req.body?.remarks || 'Donation accepted by NGO.'),
          },
        },
      },
      { new: true },
    );
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Donation not found or not pending.' });
    await Notification.create({
      userId: donation.donorId,
      title: 'Donation Accepted',
      message: `${ngo.organizationName} accepted your donation ${donation.donationCode}.`,
      type: 'DONATION_ACCEPTED',
      referenceId: donation._id.toString(),
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/me/donations/:id/reject', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can reject donations.' });
    }
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) {
      return res.status(400).json({ statusCode: 400, message: 'Rejection reason (min 3 chars) is required.' });
    }
    const donation = await Donation.findOneAndUpdate(
      { _id: req.params.id, ngoId: ngo._id, status: 'PENDING' },
      {
        $set: { status: 'REJECTED' },
        $push: {
          statusEvents: {
            previousStatus: 'PENDING',
            status: 'REJECTED',
            actorRole: 'NGO',
            updatedBy: req.user.id,
            remarks: reason,
          },
        },
      },
      { new: true },
    );
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Donation not found or not pending.' });
    await Notification.create({
      userId: donation.donorId,
      title: 'Donation Rejected',
      message: `${ngo.organizationName} could not accept ${donation.donationCode}: ${reason}`,
      type: 'DONATION_REJECTED',
      referenceId: donation._id.toString(),
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/me/donations/:id/assign-picker', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can assign pickers.' });
    }
    const picker = await Picker.findById(req.body?.pickerId);
    if (!picker || !picker.isActive || picker.verificationStatus !== 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'A verified, active picker must be selected.' });
    }
    const donation = await Donation.findOne({ _id: req.params.id, ngoId: ngo._id });
    if (!donation || !['ACCEPTED', 'FAILED_PICKUP', 'PICKER_ASSIGNED'].includes(donation.status)) {
      return res.status(400).json({ statusCode: 400, message: 'Donation must be accepted before assigning a picker.' });
    }

    for (const a of donation.assignments || []) {
      if (!['CANCELLED', 'FAILED', 'DELIVERED'].includes(a.status)) {
        a.status = 'CANCELLED';
        a.cancelReason = `Reassigned directly by ${ngo.organizationName}`;
        a.cancelledAt = new Date();
      }
    }

    const notes = String(req.body?.notes || `Assigned directly by ${ngo.organizationName}`).trim();
    const prev = donation.status;
    donation.assignments.push({
      pickerId: picker._id,
      assignedBy: req.user.id,
      status: 'ASSIGNED',
      notes,
    });
    donation.status = 'PICKER_ASSIGNED';
    donation.statusEvents.push({
      previousStatus: prev,
      status: 'PICKER_ASSIGNED',
      actorRole: 'NGO',
      updatedBy: req.user.id,
      remarks: `NGO ${ngo.organizationName} directly assigned picker ${picker.fullName}.`,
    });
    await donation.save();

    await Promise.all([
      AuditLog.create({
        actorId: req.user.id,
        actorRole: 'NGO',
        action: 'NGO_PICKER_ASSIGNED',
        entityType: 'DONATION',
        entityId: donation._id.toString(),
        details: `Picker ${picker.fullName} assigned directly by ${ngo.organizationName}`,
      }),
      Notification.create({
        userId: picker.userId,
        title: 'Direct Pickup Assignment from NGO',
        message: `${ngo.organizationName} assigned donation ${donation.donationCode} to you.`,
        type: 'PICKER_ASSIGNMENT',
        referenceId: donation._id.toString(),
      }),
      Notification.create({
        userId: donation.donorId,
        title: 'Picker Assigned by NGO',
        message: `${ngo.organizationName} assigned picker ${picker.fullName} (${picker.mobile}) for ${donation.donationCode}.`,
        type: 'PICKER_ASSIGNED',
        referenceId: donation._id.toString(),
      }),
    ]);

    const populated = await Donation.findById(donation._id)
      .populate('donorId', 'fullName email mobile')
      .populate('evidenceFileIds')
      .populate('assignments.pickerId', 'fullName mobile city verificationStatus');
    return res.json(serializeDonation(populated));
  } catch (err) {
    return next(err);
  }
});

router.post('/me/donations/:id/confirm-receipt', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can confirm receipt.' });
    }
    const donation = await Donation.findOne({ _id: req.params.id, ngoId: ngo._id, status: 'DELIVERED' });
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Donation must be DELIVERED first.' });

    donation.status = 'RECEIPT_CONFIRMED';
    const activeAssign = (donation.assignments || []).find((a) => a.status === 'DELIVERED');
    if (activeAssign && activeAssign.pickupJob) {
      activeAssign.pickupJob.ngoReceiptConfirmedAt = new Date();
    }
    donation.statusEvents.push({
      previousStatus: 'DELIVERED',
      status: 'RECEIPT_CONFIRMED',
      actorRole: 'NGO',
      updatedBy: req.user.id,
      remarks: String(req.body?.remarks || `Receipt independently confirmed by ${ngo.organizationName}.`),
    });
    await donation.save();

    await Notification.create({
      userId: donation.donorId,
      title: 'NGO Confirmed Receipt',
      message: `${ngo.organizationName} confirmed receiving your donation ${donation.donationCode}.`,
      type: 'NGO_RECEIPT_CONFIRMED',
      referenceId: donation._id.toString(),
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/me/donations/:id/distribute', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can record distributions.' });
    }
    const donation = await Donation.findOne({
      _id: req.params.id,
      ngoId: ngo._id,
      status: { $in: ['RECEIPT_CONFIRMED', 'DISTRIBUTED'] },
    });
    if (!donation) {
      return res.status(400).json({ statusCode: 400, message: 'Donation must have receipt confirmed before distribution.' });
    }
    const { itemName, distributedQuantity, remainingQuantity, unit, beneficiaryCount, beneficiarySummary, remarks, markCompleted, proofFileId } = req.body ?? {};
    if (!itemName || !distributedQuantity) {
      return res.status(400).json({ statusCode: 400, message: 'itemName and distributedQuantity are required.' });
    }
    donation.distributions.push({
      recordedBy: req.user.id,
      itemName: String(itemName).trim(),
      distributedQuantity: Math.max(1, Number(distributedQuantity)),
      remainingQuantity: Math.max(0, Number(remainingQuantity) || 0),
      unit: String(unit || 'pieces').trim(),
      beneficiaryCount: beneficiaryCount ? Number(beneficiaryCount) : null,
      beneficiarySummary: String(beneficiarySummary ?? '').trim(),
      distributionDate: new Date(),
      remarks: String(remarks ?? '').trim(),
      proofFileId: proofFileId || null,
    });
    if (proofFileId) {
      if (!donation.evidenceFileIds.some((id) => id.toString() === proofFileId)) {
        donation.evidenceFileIds.push(proofFileId);
      }
      await UploadFile.updateOne({ _id: proofFileId }, { donationId: donation._id, evidenceType: 'DISTRIBUTION_PROOF' });
    }
    const prev = donation.status;
    const nextStatus = markCompleted ? 'COMPLETED' : 'DISTRIBUTED';
    donation.status = nextStatus;
    donation.statusEvents.push({
      previousStatus: prev,
      status: nextStatus,
      actorRole: 'NGO',
      updatedBy: req.user.id,
      remarks: `${distributedQuantity} ${unit || 'pieces'} of ${itemName} distributed${beneficiarySummary ? ` (${beneficiarySummary})` : ''}.`,
    });
    await donation.save();

    await Notification.create({
      userId: donation.donorId,
      title: markCompleted ? 'Donation Completed!' : 'Items Distributed',
      message: `${ngo.organizationName} recorded distribution for ${donation.donationCode}. Thank you for your kindness!`,
      type: markCompleted ? 'DONATION_COMPLETED' : 'DONATION_DISTRIBUTED',
      referenceId: donation._id.toString(),
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.get('/me/pickers', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can view pickers.' });
    }
    const pickers = await Picker.find({ isActive: true, verificationStatus: 'VERIFIED' }).sort({ isAvailable: -1 });
    return res.json(
      pickers.map((p) => ({
        id: p._id.toString(),
        fullName: p.fullName,
        mobile: p.mobile,
        city: p.city,
        pincode: p.pincode,
        isAvailable: p.isAvailable,
        verificationStatus: p.verificationStatus,
      })),
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/me/pickers', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can add pickers.' });
    }
    const { fullName, email, mobile, password, addressLine, city, pincode } = req.body ?? {};
    if (!fullName || !email || !mobile || !password || !addressLine || !city || !pincode) {
      return res.status(400).json({ statusCode: 400, message: 'All picker fields are required.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ statusCode: 400, message: 'Picker password must be at least 8 characters.' });
    }
    const passwordHash = await argon2.hash(String(password), { type: argon2.argon2id });
    const user = await User.create({
      fullName: String(fullName).trim(),
      email: String(email).trim().toLowerCase(),
      mobile: String(mobile).trim(),
      passwordHash,
      role: 'PICKER',
      active: true,
      emailVerified: true,
    });
    let picker;
    try {
      picker = await Picker.create({
        userId: user._id,
        fullName: String(fullName).trim(),
        mobile: String(mobile).trim(),
        addressLine: String(addressLine).trim(),
        city: String(city).trim(),
        pincode: String(pincode).trim(),
        isAvailable: true,
        isActive: true,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date(),
      });
    } catch (pickerErr) {
      await User.deleteOne({ _id: user._id });
      throw pickerErr;
    }
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'NGO',
      action: 'NGO_PICKER_ADDED',
      entityType: 'PICKER',
      entityId: picker._id.toString(),
      details: `Added by ${ngo.organizationName}`,
    });
    return res.status(201).json(picker);
  } catch (err) {
    return next(err);
  }
});

router.get('/me/money-donations', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const records = await MoneyDonation.find({ ngoId: ngo._id })
      .populate('donorId', 'fullName email')
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({
      ngoId: ngo._id.toString(),
      organizationName: ngo.organizationName,
      upiId: ngo.upiId ?? null,
      upiMerchantName: ngo.upiMerchantName ?? ngo.organizationName,
      records,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
