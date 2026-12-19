import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { IncidentCampaign, IncidentContribution } from '../models/Incident.js';
import { AuditLog, Notification, SystemSetting } from '../models/Misc.js';
import { Ngo } from '../models/Ngo.js';
import { User } from '../models/User.js';
import { escapeRegex } from '../utils/regex.js';

const router = Router();

router.get('/incidents', async (req, res, next) => {
  try {
    const incidentType = String(req.query.type || '').trim();
    const search = String(req.query.search || '').trim();
    const safeSearch = search ? escapeRegex(search) : '';
    const filter = {
      isActive: true,
      verificationStatus: 'VERIFIED',
      ...(incidentType && incidentType !== 'ALL' ? { incidentType } : {}),
      ...(safeSearch
        ? {
            $or: [
              { title: { $regex: safeSearch, $options: 'i' } },
              { location: { $regex: safeSearch, $options: 'i' } },
              { beneficiarySummary: { $regex: safeSearch, $options: 'i' } },
              { story: { $regex: safeSearch, $options: 'i' } },
            ],
          }
        : {}),
    };

    const campaigns = await IncidentCampaign.find(filter)
      .populate('managingNgoId', 'organizationName location upiId verificationStatus')
      .sort({ urgency: 1, createdAt: -1 });

    const enriched = await Promise.all(
      campaigns.map(async (c) => {
        const recentSupporters = await IncidentContribution.find({ campaignId: c._id })
          .select('donorDisplayName amountInr message createdAt')
          .sort({ createdAt: -1 })
          .limit(6);
        return {
          ...c.toObject(),
          id: c._id.toString(),
          recentSupporters,
        };
      }),
    );

    return res.json(enriched);
  } catch (err) {
    return next(err);
  }
});

router.get('/incidents/contributions/my', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const list = await IncidentContribution.find({ donorId: req.user.id })
      .populate('campaignId', 'campaignCode title incidentType location')
      .sort({ createdAt: -1 });
    return res.json(list);
  } catch (err) {
    return next(err);
  }
});

router.get('/incidents/:id', async (req, res, next) => {
  try {
    const c = await IncidentCampaign.findOne({ _id: req.params.id, isActive: true, verificationStatus: 'VERIFIED' }).populate('managingNgoId', 'organizationName location upiId');
    if (!c) return res.status(404).json({ statusCode: 404, message: 'Incident relief campaign not found.' });
    const recentSupporters = await IncidentContribution.find({ campaignId: c._id })
      .select('donorDisplayName amountInr message createdAt')
      .sort({ createdAt: -1 })
      .limit(15);
    return res.json({ ...c.toObject(), id: c._id.toString(), recentSupporters });
  } catch (err) {
    return next(err);
  }
});

router.post('/incidents/report', requireAuth, async (req, res, next) => {
  try {
    const {
      title,
      incidentType,
      urgency,
      location,
      incidentDate,
      affectedFamiliesCount,
      beneficiarySummary,
      story,
      neededItemsSummary,
      photoUrl,
      goalAmountInr,
      upiId,
    } = req.body ?? {};
    if (!title || !location || !beneficiarySummary || !story || !goalAmountInr) {
      return res.status(400).json({
        statusCode: 400,
        message: 'title, location, beneficiarySummary, story, and goalAmountInr are required.',
      });
    }
    const campaignCode = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const campaign = await IncidentCampaign.create({
      campaignCode,
      title: String(title).trim(),
      incidentType: incidentType || 'OTHER',
      urgency: urgency || 'HIGH',
      location: String(location).trim(),
      incidentDate: incidentDate ? new Date(incidentDate) : new Date(),
      affectedFamiliesCount: Math.max(1, Number(affectedFamiliesCount) || 1),
      beneficiarySummary: String(beneficiarySummary).trim(),
      story: String(story).trim(),
      neededItemsSummary: String(neededItemsSummary ?? '').trim(),
      photoUrl: photoUrl || null,
      goalAmountInr: Math.max(100, Number(goalAmountInr)),
      upiId: upiId ? String(upiId).trim() : null,
      createdBy: req.user.id,
      verificationStatus: req.user.role === 'ADMIN' ? 'VERIFIED' : 'PENDING',
    });
    return res.status(201).json({ ...campaign.toObject(), id: campaign._id.toString() });
  } catch (err) {
    return next(err);
  }
});

router.post('/incidents/:id/donate', requireAuth, requireRoles('DONOR'), async (req, res, next) => {
  try {
    const campaign = await IncidentCampaign.findById(req.params.id).populate('managingNgoId');
    if (!campaign || !campaign.isActive || campaign.verificationStatus !== 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'This relief campaign is not active or verified.' });
    }

    const setting = await SystemSetting.findOne({ key: 'default' });
    const minInr = setting?.minMoneyDonationInr ?? 1;
    const amt = Number(req.body?.amountInr);
    if (!Number.isFinite(amt) || amt < minInr) {
      return res.status(400).json({ statusCode: 400, message: `Contribution must be at least INR ${minInr}.` });
    }

    const user = await User.findById(req.user.id).select('fullName');
    const isAnonymous = Boolean(req.body?.isAnonymous);
    const message = String(req.body?.message ?? '').trim();
    const effectiveUpi = campaign.upiId || campaign.managingNgoId?.upiId || null;
    const useUpi = req.body?.paymentMethod === 'UPI_QR' && Boolean(effectiveUpi);

    let upiUri = null;
    if (useUpi && effectiveUpi) {
      const params = new URLSearchParams({
        pa: effectiveUpi,
        pn: (campaign.upiMerchantName || campaign.managingNgoId?.organizationName || 'ARPIVA Relief').slice(0, 80),
        am: `${amt}.00`,
        cu: 'INR',
        tn: `RELIEF-${campaign.campaignCode}`,
      });
      upiUri = `upi://pay?${params.toString()}`;
    }

    const contributionCode = `REL-${randomBytes(4).toString('hex').toUpperCase()}`;
    const contribution = await IncidentContribution.create({
      contributionCode,
      campaignId: campaign._id,
      donorId: req.user.id,
      amountInr: amt,
      paymentMethod: useUpi ? 'UPI_QR' : 'RELIEF_DIRECT',
      upiIdUsed: useUpi ? effectiveUpi : null,
      upiUri,
      donorDisplayName: isAnonymous ? 'Kind Supporter' : user?.fullName || 'Donor',
      isAnonymous,
      message,
      status: useUpi ? 'QR_GENERATED' : 'CONFIRMED',
    });

    const updatedCampaign = await IncidentCampaign.findOneAndUpdate(
      { _id: campaign._id },
      { $inc: { raisedAmountInr: amt, supportersCount: 1 } },
      { new: true },
    );

    if (campaign.managingNgoId?.userId) {
      await Notification.create({
        userId: campaign.managingNgoId.userId,
        title: `Relief Contribution (${campaign.campaignCode})`,
        message: `${contribution.donorDisplayName} contributed INR ${amt} toward ${campaign.title}.`,
        type: 'INCIDENT_RELIEF',
        referenceId: campaign._id.toString(),
      });
    }

    await Notification.create({
      userId: req.user.id,
      title: 'Emergency Relief Contribution Confirmed',
      message: `Thank you! Contribution ${contributionCode} (INR ${amt}) recorded for ${campaign.title}.`,
      type: 'INCIDENT_RELIEF',
      referenceId: campaign._id.toString(),
    });

    return res.status(201).json({
      contribution,
      campaign: { ...updatedCampaign.toObject(), id: updatedCampaign._id.toString() },
    });
  } catch (err) {
    return next(err);
  }
});

// NGO: view and launch verified relief campaigns
router.get('/ngos/me/incidents', requireAuth, requireRoles('NGO'), async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO profile not found.' });
    const list = await IncidentCampaign.find({ managingNgoId: ngo._id }).sort({ createdAt: -1 });
    return res.json(list);
  } catch (err) {
    return next(err);
  }
});

router.post('/ngos/me/incidents', requireAuth, requireRoles('NGO'), async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ userId: req.user.id });
    if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can launch relief campaigns.' });
    }
    const {
      title,
      incidentType,
      urgency,
      location,
      incidentDate,
      affectedFamiliesCount,
      beneficiarySummary,
      story,
      neededItemsSummary,
      photoUrl,
      goalAmountInr,
      upiId,
    } = req.body ?? {};
    if (!title || !location || !beneficiarySummary || !story || !goalAmountInr) {
      return res.status(400).json({ statusCode: 400, message: 'All relief campaign fields are required.' });
    }
    const campaignCode = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const campaign = await IncidentCampaign.create({
      campaignCode,
      title: String(title).trim(),
      incidentType: incidentType || 'OTHER',
      urgency: urgency || 'HIGH',
      location: String(location).trim(),
      incidentDate: incidentDate ? new Date(incidentDate) : new Date(),
      affectedFamiliesCount: Math.max(1, Number(affectedFamiliesCount) || 1),
      beneficiarySummary: String(beneficiarySummary).trim(),
      story: String(story).trim(),
      neededItemsSummary: String(neededItemsSummary ?? '').trim(),
      photoUrl: photoUrl || null,
      goalAmountInr: Math.max(100, Number(goalAmountInr)),
      upiId: upiId ? String(upiId).trim() : ngo.upiId || null,
      upiMerchantName: ngo.organizationName,
      managingNgoId: ngo._id,
      createdBy: req.user.id,
      verificationStatus: 'VERIFIED',
      isActive: true,
    });
    return res.status(201).json(campaign);
  } catch (err) {
    return next(err);
  }
});

// Admin: manage & verify all incident relief drives
router.get('/admin/incidents', requireAuth, requireRoles('ADMIN'), async (_req, res, next) => {
  try {
    const list = await IncidentCampaign.find()
      .populate('managingNgoId', 'organizationName')
      .populate('createdBy', 'fullName email role')
      .sort({ createdAt: -1 });
    return res.json(list);
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/incidents', requireAuth, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const {
      title,
      incidentType,
      urgency,
      location,
      incidentDate,
      affectedFamiliesCount,
      beneficiarySummary,
      story,
      neededItemsSummary,
      photoUrl,
      goalAmountInr,
      upiId,
      managingNgoId,
    } = req.body ?? {};
    if (!title || !location || !beneficiarySummary || !story || !goalAmountInr) {
      return res.status(400).json({ statusCode: 400, message: 'All incident relief fields are required.' });
    }
    const campaignCode = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const campaign = await IncidentCampaign.create({
      campaignCode,
      title: String(title).trim(),
      incidentType: incidentType || 'OTHER',
      urgency: urgency || 'CRITICAL',
      location: String(location).trim(),
      incidentDate: incidentDate ? new Date(incidentDate) : new Date(),
      affectedFamiliesCount: Math.max(1, Number(affectedFamiliesCount) || 1),
      beneficiarySummary: String(beneficiarySummary).trim(),
      story: String(story).trim(),
      neededItemsSummary: String(neededItemsSummary ?? '').trim(),
      photoUrl: photoUrl || null,
      goalAmountInr: Math.max(100, Number(goalAmountInr)),
      upiId: upiId ? String(upiId).trim() : null,
      managingNgoId: managingNgoId || null,
      createdBy: req.user.id,
      verificationStatus: 'VERIFIED',
      isActive: true,
    });
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: 'INCIDENT_CAMPAIGN_CREATED',
      entityType: 'INCIDENT',
      entityId: campaign._id.toString(),
      details: campaign.title,
    });
    return res.status(201).json(campaign);
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/incidents/:id/verify', requireAuth, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!['VERIFIED', 'REJECTED', 'CLOSED'].includes(status)) {
      return res.status(400).json({ statusCode: 400, message: 'Status must be VERIFIED, REJECTED, or CLOSED.' });
    }
    const campaign = await IncidentCampaign.findByIdAndUpdate(
      req.params.id,
      {
        verificationStatus: status,
        isActive: status === 'VERIFIED',
        ...(req.body?.upiId !== undefined ? { upiId: String(req.body.upiId).trim() || null } : {}),
        ...(status === 'REJECTED' ? { rejectionReason: String(req.body?.reason || 'Rejected by admin') } : {}),
      },
      { new: true },
    );
    if (!campaign) return res.status(404).json({ statusCode: 404, message: 'Campaign not found.' });
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: `INCIDENT_${status}`,
      entityType: 'INCIDENT',
      entityId: campaign._id.toString(),
      details: campaign.title,
    });
    return res.json(campaign);
  } catch (err) {
    return next(err);
  }
});

export default router;
