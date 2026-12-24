import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { IncidentCampaign, IncidentContribution } from '../models/Incident.js';
import { AuditLog, Notification, SystemSetting } from '../models/Misc.js';
import { Ngo } from '../models/Ngo.js';
import { User } from '../models/User.js';
import { haversineDistanceKm, parseLatLngPair } from '../utils/geo.js';
import { publishIncidentEvent, subscribeIncidentsStream } from '../utils/incidentBus.js';
import { escapeRegex } from '../utils/regex.js';

const router = Router();

const VALID_RESPONSE_STATUSES = ['REPORTED', 'RESPONDING', 'RELIEF_DISPATCHED', 'ON_SITE', 'RESOLVED'];

router.get('/incidents/stream', subscribeIncidentsStream);

router.get('/incidents', async (req, res, next) => {
  try {
    const incidentType = String(req.query.type || '').trim();
    const search = String(req.query.search || '').trim();
    const safeSearch = search ? escapeRegex(search) : '';
    const latLng = parseLatLngPair(req.query.lat, req.query.lng);
    if (latLng.provided && !latLng.valid) {
      return res.status(400).json({ statusCode: 400, message: 'Both valid lat and lng query parameters are required.' });
    }
    const rawRadius = Number(req.query.radiusKm);
    const radiusKm = Number.isFinite(rawRadius) && rawRadius > 0 ? Math.min(rawRadius, 5000) : 50;
    const onlyNearby = req.query.onlyNearby === 'true';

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

    let enriched = await Promise.all(
      campaigns.map(async (c) => {
        const recentSupporters = await IncidentContribution.find({ campaignId: c._id })
          .select('donorDisplayName amountInr message createdAt')
          .sort({ createdAt: -1 })
          .limit(6);
        const obj = c.toObject();
        const incCoords = parseLatLngPair(obj.latitude, obj.longitude);
        const distanceKm =
          latLng.valid && incCoords.valid
            ? haversineDistanceKm(latLng.lat, latLng.lng, incCoords.lat, incCoords.lng)
            : null;
        return {
          ...obj,
          id: c._id.toString(),
          distanceKm,
          within50Km: distanceKm !== null ? distanceKm <= 50 : false,
          recentSupporters,
        };
      }),
    );

    if (latLng.valid) {
      if (onlyNearby) {
        enriched = enriched.filter((c) => c.distanceKm !== null && c.distanceKm <= radiusKm);
      }
      enriched.sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
        return 0;
      });
    }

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
      latitude,
      longitude,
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
    const coords = parseLatLngPair(latitude, longitude);
    if (coords.provided && !coords.valid) {
      return res.status(400).json({ statusCode: 400, message: 'Valid latitude and longitude coordinates are required.' });
    }
    const reporter = await User.findById(req.user.id).select('fullName role');
    const campaignCode = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const campaign = await IncidentCampaign.create({
      campaignCode,
      title: String(title).trim(),
      incidentType: incidentType || 'OTHER',
      urgency: urgency || 'HIGH',
      location: String(location).trim(),
      ...(coords.valid ? { latitude: coords.lat, longitude: coords.lng } : {}),
      responseStatus: 'REPORTED',
      liveResponses: [
        {
          responderId: req.user.id,
          responderName: reporter?.fullName || 'Community Reporter',
          responderRole: req.user.role,
          status: 'REPORTED',
          message: `Incident reported at ${String(location).trim()}.`,
          ...(coords.valid ? { latitude: coords.lat, longitude: coords.lng } : {}),
        },
      ],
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
    const out = { ...campaign.toObject(), id: campaign._id.toString() };
    publishIncidentEvent(campaign.verificationStatus === 'VERIFIED' ? 'incident_created' : 'incident_reported', out);
    return res.status(201).json(out);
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

    const campaignPayload = { ...updatedCampaign.toObject(), id: updatedCampaign._id.toString() };
    publishIncidentEvent('incident_donation', {
      campaign: campaignPayload,
      contribution: {
        donorDisplayName: contribution.donorDisplayName,
        amountInr: contribution.amountInr,
        message: contribution.message,
        createdAt: contribution.createdAt,
      },
    });

    return res.status(201).json({
      contribution,
      campaign: campaignPayload,
    });
  } catch (err) {
    return next(err);
  }
});

// NGO: view and launch verified relief campaigns
router.post('/incidents/:id/respond', requireAuth, requireRoles('ADMIN', 'NGO', 'PICKER'), async (req, res, next) => {
  try {
    const campaign = await IncidentCampaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ statusCode: 404, message: 'Incident campaign not found.' });
    }
    const status = VALID_RESPONSE_STATUSES.includes(req.body?.status) ? req.body.status : 'RESPONDING';
    const message = String(req.body?.message ?? '').trim();
    if (!message) {
      return res.status(400).json({ statusCode: 400, message: 'Response message is required.' });
    }
    const coords = parseLatLngPair(req.body?.latitude, req.body?.longitude);
    if (coords.provided && !coords.valid) {
      return res.status(400).json({ statusCode: 400, message: 'Valid responder latitude and longitude are required.' });
    }

    const responder = await User.findById(req.user.id).select('fullName role');
    let responderName = responder?.fullName || 'ARPIVA Responder';
    if (req.user.role === 'NGO') {
      const ngo = await Ngo.findOne({ userId: req.user.id }).select('organizationName verificationStatus isActive');
      if (!ngo || !ngo.isActive || ngo.verificationStatus !== 'VERIFIED') {
        return res.status(403).json({ statusCode: 403, message: 'Only verified active NGOs can dispatch incident responses.' });
      }
      responderName = ngo.organizationName;
    }

    campaign.responseStatus = status;
    campaign.liveResponses.unshift({
      responderId: req.user.id,
      responderName,
      responderRole: req.user.role,
      status,
      message,
      ...(coords.valid ? { latitude: coords.lat, longitude: coords.lng } : {}),
    });
    if (campaign.liveResponses.length > 30) {
      campaign.liveResponses = campaign.liveResponses.slice(0, 30);
    }
    await campaign.save();

    if (campaign.createdBy) {
      await Notification.create({
        userId: campaign.createdBy,
        title: `Live Response: ${campaign.campaignCode} (${status})`,
        message: `${responderName}: ${message}`,
        type: 'INCIDENT_RESPONSE',
        referenceId: campaign._id.toString(),
      });
    }

    const out = { ...campaign.toObject(), id: campaign._id.toString() };
    publishIncidentEvent('incident_response', out);
    return res.status(201).json(out);
  } catch (err) {
    return next(err);
  }
});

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
      latitude,
      longitude,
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
    const coords = parseLatLngPair(latitude, longitude);
    if (coords.provided && !coords.valid) {
      return res.status(400).json({ statusCode: 400, message: 'Valid latitude and longitude coordinates are required.' });
    }
    const lat = coords.valid ? coords.lat : ngo.latitude ?? null;
    const lng = coords.valid ? coords.lng : ngo.longitude ?? null;
    const campaignCode = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const campaign = await IncidentCampaign.create({
      campaignCode,
      title: String(title).trim(),
      incidentType: incidentType || 'OTHER',
      urgency: urgency || 'HIGH',
      location: String(location).trim(),
      latitude: lat,
      longitude: lng,
      responseStatus: 'RESPONDING',
      liveResponses: [
        {
          responderId: req.user.id,
          responderName: ngo.organizationName,
          responderRole: 'NGO',
          status: 'RESPONDING',
          message: `Emergency panel activated by ${ngo.organizationName}.`,
          latitude: lat,
          longitude: lng,
        },
      ],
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
    const out = { ...campaign.toObject(), id: campaign._id.toString() };
    publishIncidentEvent('incident_created', out);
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
      latitude,
      longitude,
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
    const coords = parseLatLngPair(latitude, longitude);
    if (coords.provided && !coords.valid) {
      return res.status(400).json({ statusCode: 400, message: 'Valid latitude and longitude coordinates are required.' });
    }
    const campaignCode = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const campaign = await IncidentCampaign.create({
      campaignCode,
      title: String(title).trim(),
      incidentType: incidentType || 'OTHER',
      urgency: urgency || 'CRITICAL',
      location: String(location).trim(),
      ...(coords.valid ? { latitude: coords.lat, longitude: coords.lng } : {}),
      responseStatus: 'RESPONDING',
      liveResponses: [
        {
          responderId: req.user.id,
          responderName: 'ARPIVA Emergency Command',
          responderRole: 'ADMIN',
          status: 'RESPONDING',
          message: `Verified relief panel opened for ${String(location).trim()}.`,
          ...(coords.valid ? { latitude: coords.lat, longitude: coords.lng } : {}),
        },
      ],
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
    publishIncidentEvent('incident_created', { ...campaign.toObject(), id: campaign._id.toString() });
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
    const existing = await IncidentCampaign.findById(req.params.id);
    if (!existing) return res.status(404).json({ statusCode: 404, message: 'Campaign not found.' });
    if (existing.verificationStatus === 'VERIFIED' && status === 'VERIFIED') {
      return res.status(400).json({ statusCode: 400, message: 'Incident campaign is already approved.' });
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
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: `INCIDENT_${status}`,
      entityType: 'INCIDENT',
      entityId: campaign._id.toString(),
      details: campaign.title,
    });
    publishIncidentEvent('incident_verified', { ...campaign.toObject(), id: campaign._id.toString() });
    return res.json(campaign);
  } catch (err) {
    return next(err);
  }
});

export default router;
