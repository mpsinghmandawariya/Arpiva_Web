import { Router } from 'express';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { Donation } from '../models/Donation.js';
import { AuditLog, Category, Complaint, Notification, SystemSetting } from '../models/Misc.js';
import { MoneyDonation } from '../models/MoneyDonation.js';
import { Ngo } from '../models/Ngo.js';
import { Picker } from '../models/Picker.js';
import { User } from '../models/User.js';
import { serializeDonation } from '../utils/serializeDonation.js';
import { escapeRegex } from '../utils/regex.js';
import { resolveStoragePath } from '../utils/storage.js';

const router = Router();
router.use(requireAuth, requireRoles('ADMIN'));

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [
      totalDonors,
      totalNgos,
      totalPickers,
      totalPhysicalDonations,
      totalMoneyDonations,
      pendingNgos,
      pendingPickers,
      pendingComplaints,
      awaitingAssignment,
      completedDonations,
      statusAgg,
      catAgg,
      monthAgg,
      recentLogs,
      moneyAgg,
    ] = await Promise.all([
      User.countDocuments({ role: 'DONOR' }),
      Ngo.countDocuments(),
      Picker.countDocuments(),
      Donation.countDocuments(),
      MoneyDonation.countDocuments(),
      Ngo.countDocuments({ verificationStatus: { $in: ['PENDING', 'MORE_INFO_REQUIRED'] } }),
      Picker.countDocuments({ verificationStatus: 'PENDING' }),
      Complaint.countDocuments({ status: { $in: ['OPEN', 'UNDER_REVIEW', 'IN_PROGRESS'] } }),
      Donation.countDocuments({ status: { $in: ['ACCEPTED', 'FAILED_PICKUP'] } }),
      Donation.countDocuments({ status: { $in: ['RECEIPT_CONFIRMED', 'DISTRIBUTED', 'COMPLETED'] } }),
      Donation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Donation.aggregate([
        { $unwind: '$items' },
        { $group: { _id: '$items.categoryName', count: { $sum: 1 }, quantity: { $sum: '$items.quantity' } } },
        { $sort: { count: -1 } },
      ]),
      Donation.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      AuditLog.find().populate('actorId', 'fullName email').sort({ createdAt: -1 }).limit(8),
      MoneyDonation.aggregate([{ $group: { _id: null, totalAmountInr: { $sum: '$amountInr' } } }]),
    ]);

    return res.json({
      metrics: {
        totalDonors,
        totalNgos,
        totalPickers,
        totalPhysicalDonations,
        totalMoneyDonations,
        totalMoneyAmountInr: moneyAgg[0]?.totalAmountInr ?? 0,
        pendingNgoVerifications: pendingNgos,
        pendingPickerVerifications: pendingPickers,
        pendingComplaints,
        awaitingPickerAssignment: awaitingAssignment,
        completedDonations,
      },
      charts: {
        donationsByStatus: statusAgg.map((s) => ({ status: s._id, count: s.count })),
        donationsByCategory: catAgg.map((c) => ({ categoryName: c._id, count: c.count, quantity: c.quantity })),
        donationsByMonth: monthAgg.map((m) => ({ month: m._id, count: m.count })),
      },
      recentActivity: recentLogs,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const safeSearch = search ? escapeRegex(search) : '';
    const role = String(req.query.role || '').trim();
    const filter = {
      ...(role && role !== 'ALL' ? { role } : {}),
      ...(safeSearch
        ? {
            $or: [
              { fullName: { $regex: safeSearch, $options: 'i' } },
              { email: { $regex: safeSearch, $options: 'i' } },
              { mobile: { $regex: safeSearch, $options: 'i' } },
            ],
          }
        : {}),
    };
    const items = await User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).limit(150);
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    if (req.params.id === req.user.id && req.body?.active === false) {
      return res.status(403).json({ statusCode: 403, message: 'Cannot suspend your own admin account.' });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    const active = Boolean(req.body?.active);
    if (target.role === 'ADMIN' && !active) {
      return res.status(403).json({ statusCode: 403, message: 'Administrator accounts cannot be suspended.' });
    }
    const reason = String(req.body?.reason || '').trim() || 'Admin action';
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { active, suspensionReason: active ? null : reason, suspendedAt: active ? null : new Date() },
      { new: true },
    ).select('-passwordHash');
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: active ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
      entityType: 'USER',
      entityId: req.params.id,
      details: reason,
    });
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

router.get('/ngos', async (_req, res, next) => {
  try {
    const ngos = await Ngo.find().sort({ createdAt: -1 });
    return res.json(
      ngos.map((n) => {
        const obj = n.toObject();
        return {
          ...obj,
          id: obj._id.toString(),
          isVerified: obj.verificationStatus === 'VERIFIED',
          documents: (obj.documents || []).map((d) => ({
            ...d,
            id: d._id.toString(),
            url: `/api/v1/admin/ngos/${obj._id.toString()}/documents/${d._id.toString()}`,
          })),
        };
      }),
    );
  } catch (err) {
    return next(err);
  }
});

router.get('/ngos/:id/documents/:docId', async (req, res, next) => {
  try {
    const ngo = await Ngo.findById(req.params.id);
    const doc = ngo?.documents?.id(req.params.docId);
    if (!doc) return res.status(404).json({ statusCode: 404, message: 'NGO document not found.' });
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(resolveStoragePath(doc.filePath));
  } catch (err) {
    return next(err);
  }
});

router.post('/ngos/:id/verify', async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!['VERIFIED', 'REJECTED', 'MORE_INFO_REQUIRED'].includes(status)) {
      return res.status(400).json({ statusCode: 400, message: 'Status must be VERIFIED, REJECTED, or MORE_INFO_REQUIRED.' });
    }
    const existingNgo = await Ngo.findById(req.params.id);
    if (!existingNgo) return res.status(404).json({ statusCode: 404, message: 'NGO not found.' });
    if (existingNgo.verificationStatus === 'VERIFIED' && status === 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'NGO is already approved.' });
    }
    const reason = String(req.body?.reason || '').trim();
    const ngo = await Ngo.findByIdAndUpdate(
      req.params.id,
      {
        verificationStatus: status,
        verifiedAt: status === 'VERIFIED' ? new Date() : null,
        rejectionReason: status === 'REJECTED' ? reason || 'Rejected by admin' : null,
        infoRequestReason: status === 'MORE_INFO_REQUIRED' ? reason || 'Additional documents requested' : null,
      },
      { new: true },
    );
    await Promise.all([
      AuditLog.create({
        actorId: req.user.id,
        actorRole: 'ADMIN',
        action: `NGO_${status}`,
        entityType: 'NGO',
        entityId: req.params.id,
        details: reason || status,
      }),
      Notification.create({
        userId: ngo.userId,
        title: `NGO Verification: ${status}`,
        message: reason ? `Admin update (${status}): ${reason}` : `Your NGO verification status is now ${status}.`,
        type: 'NGO_VERIFICATION',
        referenceId: ngo._id.toString(),
      }),
    ]);
    return res.json(ngo);
  } catch (err) {
    return next(err);
  }
});

router.patch('/ngos/:id/status', async (req, res, next) => {
  try {
    const isActive = Boolean(req.body?.isActive);
    const ngo = await Ngo.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO not found.' });
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: isActive ? 'NGO_ACTIVATED' : 'NGO_SUSPENDED',
      entityType: 'NGO',
      entityId: req.params.id,
      details: String(req.body?.reason || 'Admin status update'),
    });
    return res.json(ngo);
  } catch (err) {
    return next(err);
  }
});

router.patch('/ngos/:id/upi', async (req, res, next) => {
  try {
    const upiId = String(req.body?.upiId || '').trim();
    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/.test(upiId)) {
      return res.status(400).json({ statusCode: 400, message: 'Invalid UPI ID format.' });
    }
    const ngo = await Ngo.findByIdAndUpdate(
      req.params.id,
      {
        upiId,
        ...(req.body?.upiMerchantName ? { upiMerchantName: String(req.body.upiMerchantName).trim() } : {}),
      },
      { new: true },
    );
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO not found.' });
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: 'NGO_UPI_CONFIGURED',
      entityType: 'NGO',
      entityId: req.params.id,
      details: upiId,
    });
    return res.json(ngo);
  } catch (err) {
    return next(err);
  }
});

router.get('/pickers', async (_req, res, next) => {
  try {
    const pickers = await Picker.find().sort({ createdAt: -1 });
    return res.json(
      pickers.map((p) => {
        const obj = p.toObject();
        return {
          ...obj,
          id: obj._id.toString(),
          isVerified: obj.verificationStatus === 'VERIFIED',
          documents: (obj.documents || []).map((d) => ({
            ...d,
            id: d._id.toString(),
            url: `/api/v1/admin/pickers/${obj._id.toString()}/documents/${d._id.toString()}`,
          })),
        };
      }),
    );
  } catch (err) {
    return next(err);
  }
});

router.get('/pickers/:id/documents/:docId', async (req, res, next) => {
  try {
    const picker = await Picker.findById(req.params.id);
    const doc = picker?.documents?.id(req.params.docId);
    if (!doc) return res.status(404).json({ statusCode: 404, message: 'Picker document not found.' });
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(resolveStoragePath(doc.filePath));
  } catch (err) {
    return next(err);
  }
});

router.post('/pickers/:id/verify', async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!['VERIFIED', 'REJECTED', 'MORE_INFO_REQUIRED'].includes(status)) {
      return res.status(400).json({ statusCode: 400, message: 'Status must be VERIFIED, REJECTED, or MORE_INFO_REQUIRED.' });
    }
    const existingPicker = await Picker.findById(req.params.id);
    if (!existingPicker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    if (existingPicker.verificationStatus === 'VERIFIED' && status === 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'Picker is already approved.' });
    }
    const reason = String(req.body?.reason || '').trim();
    const picker = await Picker.findByIdAndUpdate(
      req.params.id,
      {
        verificationStatus: status,
        verifiedAt: status === 'VERIFIED' ? new Date() : null,
        rejectionReason: status === 'REJECTED' ? reason || 'Rejected by admin' : null,
      },
      { new: true },
    );
    await Promise.all([
      AuditLog.create({
        actorId: req.user.id,
        actorRole: 'ADMIN',
        action: `PICKER_${status}`,
        entityType: 'PICKER',
        entityId: req.params.id,
        details: reason || status,
      }),
      Notification.create({
        userId: picker.userId,
        title: `Picker Verification: ${status}`,
        message: reason ? `Admin update (${status}): ${reason}` : `Your picker account status is now ${status}.`,
        type: 'PICKER_VERIFICATION',
        referenceId: picker._id.toString(),
      }),
    ]);
    return res.json(picker);
  } catch (err) {
    return next(err);
  }
});

router.patch('/pickers/:id/status', async (req, res, next) => {
  try {
    const isActive = Boolean(req.body?.isActive);
    const picker = await Picker.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
    if (!picker) return res.status(404).json({ statusCode: 404, message: 'Picker not found.' });
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: isActive ? 'PICKER_ACTIVATED' : 'PICKER_SUSPENDED',
      entityType: 'PICKER',
      entityId: req.params.id,
      details: String(req.body?.reason || 'Admin status update'),
    });
    return res.json(picker);
  } catch (err) {
    return next(err);
  }
});

router.get('/donations', async (_req, res, next) => {
  try {
    const items = await Donation.find()
      .populate('donorId', 'fullName email mobile')
      .populate('ngoId', 'organizationName location')
      .populate('evidenceFileIds')
      .populate('assignments.pickerId', 'fullName mobile city verificationStatus')
      .sort({ createdAt: -1 })
      .limit(150);
    return res.json({ items: items.map(serializeDonation), total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.get('/assignments', async (_req, res, next) => {
  try {
    const items = await Donation.find({
      status: { $in: ['ACCEPTED', 'FAILED_PICKUP', 'PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'] },
    })
      .populate('donorId', 'fullName mobile')
      .populate('ngoId', 'organizationName location')
      .populate('assignments.pickerId', 'fullName mobile city')
      .sort({ updatedAt: -1 });
    return res.json(items.map(serializeDonation));
  } catch (err) {
    return next(err);
  }
});

router.post('/donations/:id/assign-picker', async (req, res, next) => {
  try {
    const picker = await Picker.findById(req.body?.pickerId);
    if (!picker || !picker.isActive || picker.verificationStatus !== 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'Valid verified active picker is required.' });
    }
    const donation = await Donation.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['ACCEPTED', 'FAILED_PICKUP'] } },
      {
        $set: { status: 'PICKER_ASSIGNED' },
        $push: {
          assignments: {
            pickerId: picker._id,
            assignedBy: req.user.id,
            status: 'ASSIGNED',
            notes: String(req.body?.notes || 'Assigned by Admin'),
          },
          statusEvents: {
            status: 'PICKER_ASSIGNED',
            actorRole: 'ADMIN',
            updatedBy: req.user.id,
            remarks: `Picker ${picker.fullName} assigned by Admin.`,
          },
        },
      },
      { new: true },
    );
    if (!donation) return res.status(409).json({ statusCode: 409, message: 'Donation cannot be assigned in its current status.' });
    await Promise.all([
      AuditLog.create({
        actorId: req.user.id,
        actorRole: 'ADMIN',
        action: 'PICKER_ASSIGNED',
        entityType: 'DONATION',
        entityId: donation._id.toString(),
        details: `Assigned picker ${picker.fullName}`,
      }),
      Notification.create({
        userId: picker.userId,
        title: 'New Pickup Assignment',
        message: `Admin assigned donation ${donation.donationCode} to you.`,
        type: 'PICKER_ASSIGNMENT',
        referenceId: donation._id.toString(),
      }),
      Notification.create({
        userId: donation.donorId,
        title: 'Picker Assigned',
        message: `Admin assigned picker ${picker.fullName} to collect ${donation.donationCode}.`,
        type: 'PICKER_ASSIGNED',
        referenceId: donation._id.toString(),
      }),
    ]);
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/reassign', async (req, res, next) => {
  try {
    const picker = await Picker.findById(req.body?.pickerId);
    if (!picker || !picker.isActive || picker.verificationStatus !== 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'Valid verified active picker is required.' });
    }
    const donation = await Donation.findById(req.params.donationId);
    if (!donation || !['PICKER_ASSIGNED', 'ACCEPTED', 'FAILED_PICKUP'].includes(donation.status)) {
      return res.status(400).json({ statusCode: 400, message: 'Donation cannot be reassigned now.' });
    }
    const reason = String(req.body?.reason || 'Reassigned by Admin').trim();
    for (const a of donation.assignments || []) {
      if (!['CANCELLED', 'FAILED', 'DELIVERED'].includes(a.status)) {
        a.status = 'CANCELLED';
        a.cancelReason = reason;
        a.cancelledAt = new Date();
      }
    }
    donation.assignments.push({
      pickerId: picker._id,
      assignedBy: req.user.id,
      status: 'ASSIGNED',
      notes: reason,
    });
    donation.status = 'PICKER_ASSIGNED';
    donation.statusEvents.push({
      status: 'PICKER_ASSIGNED',
      actorRole: 'ADMIN',
      updatedBy: req.user.id,
      remarks: `Reassigned to picker ${picker.fullName} (${reason}).`,
    });
    await donation.save();
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: 'PICKER_REASSIGNED',
      entityType: 'DONATION',
      entityId: donation._id.toString(),
      details: `Reassigned to ${picker.fullName}: ${reason}`,
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.post('/assignments/:donationId/cancel', async (req, res, next) => {
  try {
    const donation = await Donation.findById(req.params.donationId);
    if (!donation || donation.status !== 'PICKER_ASSIGNED') {
      return res.status(400).json({ statusCode: 400, message: 'Only PICKER_ASSIGNED assignments can be cancelled.' });
    }
    const reason = String(req.body?.reason || 'Cancelled by Admin').trim();
    for (const a of donation.assignments || []) {
      if (!['CANCELLED', 'FAILED', 'DELIVERED'].includes(a.status)) {
        a.status = 'CANCELLED';
        a.cancelReason = reason;
        a.cancelledAt = new Date();
      }
    }
    donation.status = 'ACCEPTED';
    donation.statusEvents.push({
      previousStatus: 'PICKER_ASSIGNED',
      status: 'ACCEPTED',
      actorRole: 'ADMIN',
      updatedBy: req.user.id,
      remarks: `Picker assignment cancelled: ${reason}`,
    });
    await donation.save();
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: 'ASSIGNMENT_CANCELLED',
      entityType: 'DONATION',
      entityId: donation._id.toString(),
      details: reason,
    });
    return res.json(serializeDonation(donation));
  } catch (err) {
    return next(err);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    return res.json(await Category.find().sort({ categoryName: 1 }));
  } catch (err) {
    return next(err);
  }
});

router.post('/categories', async (req, res, next) => {
  try {
    const name = String(req.body?.categoryName || '').trim();
    if (!name) return res.status(400).json({ statusCode: 400, message: 'categoryName is required.' });
    const cat = await Category.create({
      categoryName: name,
      description: String(req.body?.description || '').trim(),
      isActive: req.body?.isActive ?? true,
    });
    return res.status(201).json(cat);
  } catch (err) {
    return next(err);
  }
});

router.patch('/categories/:id', async (req, res, next) => {
  try {
    const cat = await Category.findByIdAndUpdate(
      req.params.id,
      {
        ...(req.body?.categoryName !== undefined ? { categoryName: String(req.body.categoryName).trim() } : {}),
        ...(req.body?.description !== undefined ? { description: String(req.body.description).trim() } : {}),
        ...(req.body?.isActive !== undefined ? { isActive: Boolean(req.body.isActive) } : {}),
      },
      { new: true },
    );
    if (!cat) return res.status(404).json({ statusCode: 404, message: 'Category not found.' });
    return res.json(cat);
  } catch (err) {
    return next(err);
  }
});

router.delete('/categories/:id', async (req, res, next) => {
  try {
    const cat = await Category.findById(req.params.id);
    if (!cat) return res.status(404).json({ statusCode: 404, message: 'Category not found.' });
    const inUse = await Donation.exists({ 'items.categoryName': cat.categoryName });
    if (inUse) {
      return res.status(409).json({
        statusCode: 409,
        message: 'Category is referenced by existing donations and cannot be deleted. Deactivate it instead.',
      });
    }
    await cat.deleteOne();
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/complaints', async (_req, res, next) => {
  try {
    const items = await Complaint.find().populate('userId', 'fullName email role').sort({ createdAt: -1 });
    return res.json(items);
  } catch (err) {
    return next(err);
  }
});

router.patch('/complaints/:id', async (req, res, next) => {
  try {
    const nextStatus = req.body?.status;
    const update = {
      assignedAdminId: req.user.id,
      ...(nextStatus ? { status: nextStatus } : {}),
      ...(req.body?.internalNotes !== undefined ? { internalNotes: String(req.body.internalNotes).trim() } : {}),
      ...(req.body?.resolutionNotes !== undefined ? { resolutionNotes: String(req.body.resolutionNotes).trim() } : {}),
    };
    if (nextStatus === 'RESOLVED') update.resolvedAt = new Date();
    if (nextStatus === 'CLOSED') update.closedAt = new Date();

    const item = await Complaint.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!item) return res.status(404).json({ statusCode: 404, message: 'Complaint not found.' });
    await Promise.all([
      AuditLog.create({
        actorId: req.user.id,
        actorRole: 'ADMIN',
        action: 'COMPLAINT_UPDATED',
        entityType: 'COMPLAINT',
        entityId: item._id.toString(),
        details: `Status -> ${item.status}`,
      }),
      Notification.create({
        userId: item.userId,
        title: `Complaint ${item.complaintCode} Updated`,
        message: `Your support ticket is now ${item.status}${item.resolutionNotes ? `: ${item.resolutionNotes}` : ''}`,
        type: 'COMPLAINT_UPDATE',
        referenceId: item._id.toString(),
      }),
    ]);
    return res.json(item);
  } catch (err) {
    return next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const { status, category, from, to, format } = req.query;
    const filter = {};
    if (status && status !== 'ALL') filter.status = status;
    if (category && category !== 'ALL') filter['items.categoryName'] = category;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(String(from));
      if (to) filter.createdAt.$lte = new Date(new Date(String(to)).setHours(23, 59, 59, 999));
    }
    const donations = await Donation.find(filter)
      .populate('donorId', 'fullName email')
      .populate('ngoId', 'organizationName location')
      .sort({ createdAt: -1 })
      .limit(500);

    const rows = donations.map((d) => ({
      donationCode: d.donationCode,
      status: d.status,
      donorName: d.donorId?.fullName || 'N/A',
      donorEmail: d.donorId?.email || 'N/A',
      ngoName: d.ngoId?.organizationName || 'N/A',
      city: d.pickupAddress?.city || 'N/A',
      itemsSummary: (d.items || []).map((i) => `${i.itemName} (${i.quantity} ${i.unit})`).join('; '),
      pickupDate: d.pickupDate?.toISOString?.().slice(0, 10) ?? '',
      createdAt: d.createdAt?.toISOString?.() ?? '',
    }));

    if (String(format || '').toLowerCase() === 'csv') {
      const headers = ['Donation Code', 'Status', 'Donor', 'Donor Email', 'NGO', 'City', 'Items', 'Pickup Date', 'Created At'];
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csvLines = [
        headers.join(','),
        ...rows.map((r) =>
          [r.donationCode, r.status, r.donorName, r.donorEmail, r.ngoName, r.city, r.itemsSummary, r.pickupDate, r.createdAt]
            .map(esc)
            .join(','),
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="arpiva-donations-report.csv"');
      return res.send(csvLines.join('\n'));
    }

    return res.json({ count: rows.length, rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/money-qr', async (_req, res, next) => {
  try {
    const items = await MoneyDonation.find()
      .populate('donorId', 'fullName email')
      .populate('ngoId', 'organizationName upiId')
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json(items);
  } catch (err) {
    return next(err);
  }
});

router.get('/audit-logs', async (_req, res, next) => {
  try {
    const items = await AuditLog.find().populate('actorId', 'fullName email').sort({ createdAt: -1 }).limit(100);
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    let setting = await SystemSetting.findOne({ key: 'default' });
    if (!setting) setting = await SystemSetting.create({ key: 'default', minMoneyDonationInr: 1 });
    return res.json(setting);
  } catch (err) {
    return next(err);
  }
});

router.patch('/settings', async (req, res, next) => {
  try {
    const setting = await SystemSetting.findOneAndUpdate(
      { key: 'default' },
      {
        ...(req.body?.minMoneyDonationInr !== undefined ? { minMoneyDonationInr: Number(req.body.minMoneyDonationInr) } : {}),
        ...(req.body?.maxMoneyDonationInr !== undefined ? { maxMoneyDonationInr: Number(req.body.maxMoneyDonationInr) } : {}),
        ...(req.body?.maxUploadSizeMb !== undefined ? { maxUploadSizeMb: Number(req.body.maxUploadSizeMb) } : {}),
        ...(req.body?.maintenanceMode !== undefined ? { maintenanceMode: Boolean(req.body.maintenanceMode) } : {}),
        updatedBy: req.user.id,
      },
      { new: true, upsert: true },
    );
    return res.json(setting);
  } catch (err) {
    return next(err);
  }
});

export default router;
