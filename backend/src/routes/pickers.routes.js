import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { Donation } from '../models/Donation.js';
import { Notification, UploadFile } from '../models/Misc.js';
import { Ngo } from '../models/Ngo.js';
import { Picker } from '../models/Picker.js';
import { serializeDonation } from '../utils/serializeDonation.js';
import { MAX_UPLOAD_SIZE_BYTES, resolveStoragePath, saveValidatedFile } from '../utils/storage.js';

const router = Router();
const upload = multer({ limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 } });

router.use(requireAuth, requireRoles('PICKER'));

function serializePicker(pickerDoc) {
  if (!pickerDoc) return null;
  const obj = typeof pickerDoc.toObject === 'function' ? pickerDoc.toObject() : { ...pickerDoc };
  return {
    ...obj,
    id: obj._id.toString(),
    isVerified: obj.verificationStatus === 'VERIFIED',
    documents: (obj.documents || []).map((d) => ({
      ...d,
      id: d._id.toString(),
      url: `/api/v1/pickers/me/documents/${d._id.toString()}`,
    })),
  };
}

function getActivePickerAssignment(donation, pickerId) {
  return (donation.assignments || []).find(
    (a) =>
      a.pickerId.toString() === pickerId.toString() &&
      !['CANCELLED', 'FAILED'].includes(a.status),
  );
}

router.post('/register', async (req, res, next) => {
  try {
    const existing = await Picker.findOne({ userId: req.user.id });
    if (existing) return res.status(409).json({ statusCode: 409, message: 'Picker profile already exists.' });
    const { fullName, mobile, addressLine, city, pincode } = req.body ?? {};
    if (!fullName || !mobile || !addressLine || !city || !pincode) {
      return res.status(400).json({ statusCode: 400, message: 'All picker registration fields are required.' });
    }
    const picker = await Picker.create({
      userId: req.user.id,
      fullName: String(fullName).trim(),
      mobile: String(mobile).trim(),
      addressLine: String(addressLine).trim(),
      city: String(city).trim(),
      pincode: String(pincode).trim(),
    });
    return res.status(201).json(serializePicker(picker));
  } catch (err) {
    return next(err);
  }
});

router.get('/me', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.json(null);
    return res.json(serializePicker(picker));
  } catch (err) {
    return next(err);
  }
});

router.patch('/me', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker profile not found.' });
    for (const f of ['fullName', 'mobile', 'addressLine', 'city', 'pincode']) {
      if (req.body?.[f] !== undefined) picker[f] = String(req.body[f]).trim();
    }
    await picker.save();
    return res.json(serializePicker(picker));
  } catch (err) {
    return next(err);
  }
});

router.patch('/me/availability', async (req, res, next) => {
  try {
    const picker = await Picker.findOneAndUpdate(
      { userId: req.user.id },
      { isAvailable: Boolean(req.body?.isAvailable) },
      { new: true },
    );
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker profile not found.' });
    return res.json(serializePicker(picker));
  } catch (err) {
    return next(err);
  }
});

router.post('/me/documents', upload.single('file'), async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Register picker profile first.' });
    const docType = String(req.body?.documentType || 'IDENTITY_PROOF').trim();
    const stored = await saveValidatedFile(req.file, 'picker-documents', true);
    picker.documents.push({ documentType: docType, ...stored });
    await picker.save();
    const added = picker.documents[picker.documents.length - 1];
    return res.status(201).json({
      ...added.toObject(),
      id: added._id.toString(),
      url: `/api/v1/pickers/me/documents/${added._id.toString()}`,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me/documents/:docId', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    const doc = picker?.documents?.id(req.params.docId);
    if (!doc) return res.status(404).json({ statusCode: 404, message: 'Document not found.' });
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(resolveStoragePath(doc.filePath));
  } catch (err) {
    return next(err);
  }
});

router.get('/available-donations', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker || !picker.isActive || picker.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active pickers can browse open jobs.' });
    }
    const donations = await Donation.find({ status: { $in: ['ACCEPTED', 'FAILED_PICKUP'] } })
      .populate('ngoId', 'organizationName location addressText contactPhone')
      .populate('evidenceFileIds')
      .sort({ pickupDate: 1 });
    return res.json(
      donations.map((d) => {
        const s = serializeDonation(d);
        return {
          id: s.id,
          donationCode: s.donationCode,
          status: s.status,
          pickupDate: s.pickupDate,
          pickupTimeSlot: s.pickupTimeSlot,
          ngo: s.ngoId,
          pickupArea: `${d.pickupAddress.city}, ${d.pickupAddress.state} ${d.pickupAddress.pincode}`,
          items: s.items,
          itemPhotos: s.itemPhotos,
        };
      }),
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/donations/:donationId/pick', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker || !picker.isActive || picker.verificationStatus !== 'VERIFIED' || !picker.isAvailable) {
      return res.status(403).json({ statusCode: 403, message: 'Picker must be verified, active, and available.' });
    }
    const donation = await Donation.findOneAndUpdate(
      { _id: req.params.donationId, status: { $in: ['ACCEPTED', 'FAILED_PICKUP'] } },
      {
        $set: { status: 'PICKER_ASSIGNED' },
        $push: {
          assignments: {
            pickerId: picker._id,
            assignedBy: req.user.id,
            status: 'ACCEPTED',
            notes: 'Self-picked by verified picker.',
            pickupJob: { confirmedAt: new Date() },
          },
          statusEvents: {
            status: 'PICKER_ASSIGNED',
            actorRole: 'PICKER',
            updatedBy: req.user.id,
            remarks: `Picker ${picker.fullName} claimed and accepted this pickup.`,
          },
        },
      },
      { new: true },
    );
    if (!donation) return res.status(409).json({ statusCode: 409, message: 'Donation already claimed or unavailable.' });
    await Notification.create({
      userId: donation.donorId,
      title: 'Picker Assigned',
      message: `${picker.fullName} is assigned to collect your donation ${donation.donationCode}.`,
      type: 'PICKER_ASSIGNED',
      referenceId: donation._id.toString(),
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.get('/me/assignments', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker profile not found.' });
    const donations = await Donation.find({ 'assignments.pickerId': picker._id })
      .populate('ngoId', 'organizationName location addressText city state pincode contactPhone')
      .populate('donorId', 'fullName mobile')
      .populate('evidenceFileIds')
      .populate('assignments.pickerId', 'fullName mobile city verificationStatus')
      .sort({ updatedAt: -1 });
    return res.json(donations.map(serializeDonation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/confirm', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({ _id: req.params.donationId, 'assignments.pickerId': picker._id });
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Assignment not found.' });
    const assign = getActivePickerAssignment(donation, picker._id);
    if (!assign || assign.status !== 'ASSIGNED') {
      return res.status(400).json({ statusCode: 400, message: 'Assignment is not awaiting confirmation.' });
    }
    assign.status = 'ACCEPTED';
    assign.pickupJob = { ...(assign.pickupJob || {}), confirmedAt: new Date() };
    donation.statusEvents.push({
      previousStatus: donation.status,
      status: donation.status,
      actorRole: 'PICKER',
      updatedBy: req.user.id,
      remarks: `Picker ${picker.fullName} confirmed the assignment.`,
    });
    await donation.save();
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/arrive-pickup', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({ _id: req.params.donationId, 'assignments.pickerId': picker._id });
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Assignment not found.' });
    const assign = getActivePickerAssignment(donation, picker._id);
    if (!assign || !['ASSIGNED', 'ACCEPTED'].includes(assign.status)) {
      return res.status(400).json({ statusCode: 400, message: 'Cannot mark arrival at donor pickup.' });
    }
    assign.status = 'ARRIVED_PICKUP';
    assign.pickupJob = { ...(assign.pickupJob || {}), arrivedPickupAt: new Date() };
    donation.statusEvents.push({
      previousStatus: donation.status,
      status: donation.status,
      actorRole: 'PICKER',
      updatedBy: req.user.id,
      remarks: `Picker ${picker.fullName} arrived at donor pickup address.`,
    });
    await donation.save();
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/pickup-proof', upload.single('file'), async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({ _id: req.params.donationId, 'assignments.pickerId': picker._id });
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Assignment not found.' });
    const stored = await saveValidatedFile(req.file, 'pickup-proofs', false);
    const record = await UploadFile.create({
      donationId: donation._id,
      uploadedBy: req.user.id,
      evidenceType: 'PICKUP_PROOF',
      ...stored,
    });
    donation.evidenceFileIds.push(record._id);
    const assign = getActivePickerAssignment(donation, picker._id);
    if (assign) {
      assign.pickupJob = { ...(assign.pickupJob || {}), pickupProofFileId: record._id };
    }
    await donation.save();
    return res.status(201).json({
      id: record._id.toString(),
      evidenceType: record.evidenceType,
      url: `/api/v1/uploads/${record._id.toString()}`,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/confirm-pickup', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({
      _id: req.params.donationId,
      status: 'PICKER_ASSIGNED',
      'assignments.pickerId': picker._id,
    }).populate('evidenceFileIds');
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Cannot confirm pickup for this donation.' });
    const assign = getActivePickerAssignment(donation, picker._id);
    const hasPickupProof =
      Boolean(assign?.pickupJob?.pickupProofFileId) ||
      (donation.evidenceFileIds || []).some((f) => f.evidenceType === 'PICKUP_PROOF');
    if (!hasPickupProof) {
      return res.status(400).json({ statusCode: 400, message: 'Mandatory pickup proof photo must be uploaded first.' });
    }
    assign.status = 'PICKED_UP';
    assign.pickupJob = {
      ...(assign.pickupJob || {}),
      pickedUpAt: new Date(),
      pickupNotes: String(req.body?.notes || '').trim(),
    };
    donation.status = 'PICKED_UP';
    donation.statusEvents.push({
      previousStatus: 'PICKER_ASSIGNED',
      status: 'PICKED_UP',
      actorRole: 'PICKER',
      updatedBy: req.user.id,
      remarks: `Items collected by ${picker.fullName} with pickup photo proof.`,
    });
    await donation.save();

    const ngo = await Ngo.findById(donation.ngoId);
    await Promise.all([
      Notification.create({
        userId: donation.donorId,
        title: 'Items Picked Up',
        message: `${picker.fullName} collected your donation ${donation.donationCode}.`,
        type: 'DONATION_PICKED_UP',
        referenceId: donation._id.toString(),
      }),
      ngo
        ? Notification.create({
            userId: ngo.userId,
            title: 'Donation Collected by Picker',
            message: `${picker.fullName} picked up ${donation.donationCode} from the donor.`,
            type: 'DONATION_PICKED_UP',
            referenceId: donation._id.toString(),
          })
        : Promise.resolve(),
    ]);
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/start-transit', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({
      _id: req.params.donationId,
      status: 'PICKED_UP',
      'assignments.pickerId': picker._id,
    });
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Donation must be PICKED_UP before transit.' });
    const assign = getActivePickerAssignment(donation, picker._id);
    if (!assign) return res.status(400).json({ statusCode: 400, message: 'Active assignment not found.' });
    assign.status = 'IN_TRANSIT';
    assign.pickupJob = { ...(assign.pickupJob || {}), inTransitAt: new Date() };
    donation.status = 'IN_TRANSIT';
    donation.statusEvents.push({
      previousStatus: 'PICKED_UP',
      status: 'IN_TRANSIT',
      actorRole: 'PICKER',
      updatedBy: req.user.id,
      remarks: `${picker.fullName} started transit toward NGO.`,
    });
    await donation.save();
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/arrive-delivery', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({
      _id: req.params.donationId,
      status: { $in: ['PICKED_UP', 'IN_TRANSIT'] },
      'assignments.pickerId': picker._id,
    });
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Cannot mark arrival at NGO.' });
    const assign = getActivePickerAssignment(donation, picker._id);
    if (!assign) return res.status(400).json({ statusCode: 400, message: 'Active assignment not found.' });
    assign.status = 'ARRIVED_DELIVERY';
    assign.pickupJob = { ...(assign.pickupJob || {}), arrivedDeliveryAt: new Date() };
    donation.statusEvents.push({
      previousStatus: donation.status,
      status: donation.status,
      actorRole: 'PICKER',
      updatedBy: req.user.id,
      remarks: `${picker.fullName} arrived at NGO delivery location.`,
    });
    await donation.save();
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/delivery-proof', upload.single('file'), async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({ _id: req.params.donationId, 'assignments.pickerId': picker._id });
    if (!donation) return res.status(404).json({ statusCode: 404, message: 'Assignment not found.' });
    const stored = await saveValidatedFile(req.file, 'delivery-proofs', false);
    const record = await UploadFile.create({
      donationId: donation._id,
      uploadedBy: req.user.id,
      evidenceType: 'DELIVERY_PROOF',
      ...stored,
    });
    donation.evidenceFileIds.push(record._id);
    const assign = getActivePickerAssignment(donation, picker._id);
    if (assign) {
      assign.pickupJob = { ...(assign.pickupJob || {}), deliveryProofFileId: record._id };
    }
    await donation.save();
    return res.status(201).json({
      id: record._id.toString(),
      evidenceType: record.evidenceType,
      url: `/api/v1/uploads/${record._id.toString()}`,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/confirm-delivery', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const donation = await Donation.findOne({
      _id: req.params.donationId,
      status: { $in: ['PICKED_UP', 'IN_TRANSIT'] },
      'assignments.pickerId': picker._id,
    }).populate('evidenceFileIds');
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Cannot confirm delivery for this donation.' });
    const assign = getActivePickerAssignment(donation, picker._id);
    const hasDeliveryProof =
      Boolean(assign?.pickupJob?.deliveryProofFileId) ||
      (donation.evidenceFileIds || []).some((f) => f.evidenceType === 'DELIVERY_PROOF');
    if (!hasDeliveryProof) {
      return res.status(400).json({ statusCode: 400, message: 'Mandatory delivery proof photo must be uploaded first.' });
    }
    const prev = donation.status;
    assign.status = 'DELIVERED';
    assign.completedAt = new Date();
    assign.pickupJob = {
      ...(assign.pickupJob || {}),
      deliveredAt: new Date(),
      deliveryNotes: String(req.body?.notes || '').trim(),
    };
    donation.status = 'DELIVERED';
    donation.statusEvents.push({
      previousStatus: prev,
      status: 'DELIVERED',
      actorRole: 'PICKER',
      updatedBy: req.user.id,
      remarks: `Delivered to NGO by ${picker.fullName} with delivery photo proof. Awaiting NGO confirmation.`,
    });
    await donation.save();

    const ngo = await Ngo.findById(donation.ngoId);
    await Promise.all([
      Notification.create({
        userId: donation.donorId,
        title: 'Donation Delivered to NGO',
        message: `Your donation ${donation.donationCode} was delivered by ${picker.fullName}.`,
        type: 'DONATION_DELIVERED',
        referenceId: donation._id.toString(),
      }),
      ngo
        ? Notification.create({
            userId: ngo.userId,
            title: 'Delivery Ready for Receipt Confirmation',
            message: `${picker.fullName} delivered ${donation.donationCode}. Please confirm receipt in your portal.`,
            type: 'DONATION_DELIVERED',
            referenceId: donation._id.toString(),
          })
        : Promise.resolve(),
    ]);
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/fail', async (req, res, next) => {
  try {
    const picker = await Picker.findOne({ userId: req.user.id });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) {
      return res.status(400).json({ statusCode: 400, message: 'Failure reason (min 3 chars) is required.' });
    }
    const donation = await Donation.findOne({
      _id: req.params.donationId,
      status: { $in: ['PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'] },
      'assignments.pickerId': picker._id,
    });
    if (!donation) return res.status(400).json({ statusCode: 400, message: 'Active assignment not found.' });
    const assign = getActivePickerAssignment(donation, picker._id);
    if (!assign) return res.status(400).json({ statusCode: 400, message: 'Active assignment not found.' });
    const prev = donation.status;
    assign.status = 'FAILED';
    assign.pickupJob = { ...(assign.pickupJob || {}), failureReason: reason };
    donation.status = 'FAILED_PICKUP';
    donation.statusEvents.push({
      previousStatus: prev,
      status: 'FAILED_PICKUP',
      actorRole: 'PICKER',
      updatedBy: req.user.id,
      remarks: `Pickup reported failed by ${picker.fullName}: ${reason}`,
    });
    await donation.save();

    await Notification.create({
      userId: donation.donorId,
      title: 'Pickup Reported Failed',
      message: `Pickup for ${donation.donationCode} could not be completed: ${reason}`,
      type: 'PICKUP_FAILED',
      referenceId: donation._id.toString(),
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

export default router;
