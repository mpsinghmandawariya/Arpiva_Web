import { constants as fsConstants } from 'node:fs';
import fs from 'node:fs/promises';
import { Router } from 'express';
import { getDatabaseHealth } from '../config/db.js';
import { env } from '../config/env.js';
import { Category, SystemSetting } from '../models/Misc.js';
import { Ngo } from '../models/Ngo.js';
import { MAX_DONATION_RADIUS_KM, haversineDistanceKm, parseLatLngPair } from '../utils/geo.js';
import { escapeRegex } from '../utils/regex.js';
import { resolveStoragePath } from '../utils/storage.js';

const router = Router();

async function checkStorageWritable() {
  try {
    await fs.mkdir(env.storageRoot, { recursive: true });
    await fs.access(env.storageRoot, fsConstants.R_OK | fsConstants.W_OK);
    return { status: 'ok' };
  } catch (err) {
    return { status: 'error', message: err?.message || 'Storage inaccessible' };
  }
}

router.get('/health/live', (_req, res) => {
  return res.status(200).json({
    status: 'alive',
    service: 'arpiva-mern-backend',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get('/health/ready', async (_req, res) => {
  const [database, storage] = await Promise.all([getDatabaseHealth(), checkStorageWritable()]);
  const ready = database.status === 'up' && storage.status === 'ok';
  return res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'not_ready',
    ready,
    service: 'arpiva-mern-backend',
    timestamp: new Date().toISOString(),
    database,
    storage,
  });
});

router.get('/health', async (_req, res) => {
  const [database, storage] = await Promise.all([getDatabaseHealth(), checkStorageWritable()]);
  const healthy = database.status === 'up' && storage.status === 'ok';
  const mem = process.memoryUsage();
  return res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    service: 'arpiva-mern-backend',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
    storage,
    cdnEnabled: Boolean(env.cdnBaseUrl),
    memoryMb: {
      rss: Math.round(mem.rss / (1024 * 1024)),
      heapUsed: Math.round(mem.heapUsed / (1024 * 1024)),
    },
  });
});

router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ categoryName: 1 });
    return res.json(categories);
  } catch (err) {
    return next(err);
  }
});

router.get('/settings/public', async (_req, res, next) => {
  try {
    const setting = await SystemSetting.findOne({ key: 'default' });
    return res.json({
      minMoneyDonationInr: setting?.minMoneyDonationInr ?? 1,
      maxMoneyDonationInr: setting?.maxMoneyDonationInr ?? 100000,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/ngos', async (req, res, next) => {
  try {
    const onlyVerified = req.query.verified !== 'false';
    const search = String(req.query.search || '').trim();
    const safeSearch = search ? escapeRegex(search) : '';
    const category = String(req.query.category || '').trim();
    const latLng = parseLatLngPair(req.query.lat, req.query.lng);
    if (latLng.provided && !latLng.valid) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Both valid lat (-90 to 90) and lng (-180 to 180) query parameters are required.',
      });
    }
    const rawRadius = Number(req.query.radiusKm);
    const radiusKm = Number.isFinite(rawRadius) && rawRadius > 0 ? Math.min(rawRadius, 500) : MAX_DONATION_RADIUS_KM;

    const filter = {
      isActive: true,
      ...(onlyVerified ? { verificationStatus: 'VERIFIED' } : {}),
      ...(category && category !== 'All' ? { acceptedCategories: category } : {}),
      ...(safeSearch
        ? {
            $or: [
              { organizationName: { $regex: safeSearch, $options: 'i' } },
              { description: { $regex: safeSearch, $options: 'i' } },
              { location: { $regex: safeSearch, $options: 'i' } },
              { city: { $regex: safeSearch, $options: 'i' } },
            ],
          }
        : {}),
    };
    const ngos = await Ngo.find(filter).sort({ organizationName: 1 }).select('-documents');
    let mapped = ngos.map((n) => {
      const obj = n.toObject();
      const activeReqs = (obj.requirements || []).filter((r) => r.status === 'ACTIVE');
      const ngoCoords = parseLatLngPair(obj.latitude, obj.longitude);
      const distanceKm =
        latLng.valid && ngoCoords.valid
          ? haversineDistanceKm(latLng.lat, latLng.lng, ngoCoords.lat, ngoCoords.lng)
          : null;
      return {
        ...obj,
        id: n._id.toString(),
        isVerified: n.verificationStatus === 'VERIFIED',
        activeRequirementsCount: activeReqs.length,
        activeRequirements: activeReqs,
        distanceKm,
      };
    });

    if (latLng.valid) {
      mapped = mapped
        .filter((n) => n.distanceKm !== null && n.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }

    return res.json(mapped);
  } catch (err) {
    return next(err);
  }
});

router.get('/ngos/:id', async (req, res, next) => {
  if (['me', 'requirements', 'register'].includes(req.params.id)) return next();
  try {
    const ngo = await Ngo.findOne({ _id: req.params.id, isActive: true }).select('-documents');
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO not found.' });
    const obj = ngo.toObject();
    const activeReqs = (obj.requirements || []).filter((r) => r.status === 'ACTIVE');
    return res.json({
      ...obj,
      id: ngo._id.toString(),
      isVerified: ngo.verificationStatus === 'VERIFIED',
      activeRequirementsCount: activeReqs.length,
      activeRequirements: activeReqs,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/ngos/:id/requirements', async (req, res, next) => {
  try {
    const ngo = await Ngo.findOne({ _id: req.params.id, isActive: true }).select('organizationName requirements');
    if (!ngo) return res.status(404).json({ statusCode: 404, message: 'NGO not found.' });
    const activeReqs = (ngo.requirements || []).filter((r) => r.status === 'ACTIVE');
    return res.json(activeReqs);
  } catch (err) {
    return next(err);
  }
});

router.get('/ngos/:id/logo', async (req, res, next) => {
  try {
    const ngo = await Ngo.findById(req.params.id).select('documents');
    const logo = (ngo?.documents ?? [])
      .filter((d) => d.documentType === 'ORGANIZATION_LOGO' && d.mimeType?.startsWith('image/'))
      .pop();
    if (!logo) return res.status(404).json({ statusCode: 404, message: 'NGO logo not found.' });
    res.setHeader('Content-Type', logo.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.setHeader('CDN-Cache-Control', 'public, max-age=3600');
    res.setHeader('Vary', 'Accept-Encoding');
    return res.sendFile(resolveStoragePath(logo.filePath));
  } catch (err) {
    return next(err);
  }
});

export default router;
