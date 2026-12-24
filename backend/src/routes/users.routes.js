import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import { Notification, UploadFile } from '../models/Misc.js';
import { User } from '../models/User.js';
import { parseLatLngPair } from '../utils/geo.js';
import { MAX_UPLOAD_SIZE_BYTES, saveValidatedFile } from '../utils/storage.js';

const router = Router();
const upload = multer({ limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 } });

router.get('/users/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-passwordHash');
    if (!user) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    const { fullName, mobile, city, village, pincode, latitude, longitude, bloodGroup, language, about } = req.body ?? {};
    let profileCoords = null;
    if (latitude !== undefined || longitude !== undefined) {
      const parsed = parseLatLngPair(latitude, longitude);
      if (parsed.provided && !parsed.valid) {
        return res.status(400).json({ statusCode: 400, message: 'Valid latitude (-90 to 90) and longitude (-180 to 180) coordinates are required.' });
      }
      if (parsed.valid) profileCoords = { latitude: parsed.lat, longitude: parsed.lng };
    }
    if (fullName !== undefined) user.fullName = String(fullName).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim() || undefined;
    user.profile = {
      ...(user.profile?.toObject?.() ?? user.profile ?? {}),
      ...(city !== undefined ? { city: String(city).trim() } : {}),
      ...(village !== undefined ? { village: String(village).trim() } : {}),
      ...(pincode !== undefined ? { pincode: String(pincode).trim() } : {}),
      ...(profileCoords ?? {}),
      ...(bloodGroup !== undefined ? { bloodGroup: String(bloodGroup).trim() } : {}),
      ...(language !== undefined ? { language: String(language).trim() } : {}),
      ...(about !== undefined ? { about: String(about).trim() } : {}),
    };
    await user.save();
    const safe = user.toObject();
    delete safe.passwordHash;
    return res.json(safe);
  } catch (err) {
    return next(err);
  }
});

router.post('/users/me/avatar', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    const stored = await saveValidatedFile(req.file, 'avatars', false);
    const record = await UploadFile.create({
      uploadedBy: req.user.id,
      evidenceType: 'ITEM_PHOTO',
      ...stored,
    });
    const url = `/api/v1/uploads/${record._id.toString()}`;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    user.profile = { ...(user.profile?.toObject?.() ?? user.profile ?? {}), profileImage: url };
    await user.save();
    return res.status(201).json({ id: record._id.toString(), url });
  } catch (err) {
    return next(err);
  }
});

router.get('/addresses', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('addresses');
    return res.json(user?.addresses ?? []);
  } catch (err) {
    return next(err);
  }
});

router.post('/addresses', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    const { addressLine, landmark, city, state, pincode, contactNumber, latitude, longitude, isDefault } = req.body ?? {};
    if (!addressLine || !city || !state || !pincode) {
      return res.status(400).json({ statusCode: 400, message: 'addressLine, city, state, and pincode are required.' });
    }
    const coords = parseLatLngPair(latitude, longitude);
    if (!coords.valid) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Pickup address latitude and longitude are required to match verified NGOs within 50 km.',
      });
    }
    if (isDefault) {
      for (const a of user.addresses) a.isDefault = false;
    }
    user.addresses.push({
      addressLine: String(addressLine).trim(),
      landmark: String(landmark ?? '').trim(),
      city: String(city).trim(),
      state: String(state).trim(),
      pincode: String(pincode).trim(),
      contactNumber: String(contactNumber ?? '').trim(),
      latitude: coords.lat,
      longitude: coords.lng,
      isDefault: Boolean(isDefault) || user.addresses.length === 0,
    });
    await user.save();
    return res.status(201).json(user.addresses[user.addresses.length - 1]);
  } catch (err) {
    return next(err);
  }
});

router.patch('/addresses/:addressId', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    const target = user.addresses.id(req.params.addressId);
    if (!target) return res.status(404).json({ statusCode: 404, message: 'Address not found.' });
    const { addressLine, landmark, city, state, pincode, contactNumber, latitude, longitude } = req.body ?? {};
    if (latitude !== undefined || longitude !== undefined) {
      const coords = parseLatLngPair(latitude, longitude);
      if (!coords.valid) {
        return res.status(400).json({ statusCode: 400, message: 'Valid latitude and longitude coordinates are required.' });
      }
      target.latitude = coords.lat;
      target.longitude = coords.lng;
    }
    if (addressLine !== undefined) target.addressLine = String(addressLine).trim();
    if (landmark !== undefined) target.landmark = String(landmark).trim();
    if (city !== undefined) target.city = String(city).trim();
    if (state !== undefined) target.state = String(state).trim();
    if (pincode !== undefined) target.pincode = String(pincode).trim();
    if (contactNumber !== undefined) target.contactNumber = String(contactNumber).trim();
    await user.save();
    return res.json(target);
  } catch (err) {
    return next(err);
  }
});

router.patch('/addresses/:addressId/default', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    const target = user.addresses.id(req.params.addressId);
    if (!target) return res.status(404).json({ statusCode: 404, message: 'Address not found.' });
    for (const a of user.addresses) a.isDefault = a._id.equals(target._id);
    await user.save();
    return res.json(user.addresses);
  } catch (err) {
    return next(err);
  }
});

router.delete('/addresses/:addressId', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ statusCode: 404, message: 'User not found.' });
    const target = user.addresses.id(req.params.addressId);
    if (!target) return res.status(404).json({ statusCode: 404, message: 'Address not found.' });
    target.deleteOne();
    if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
      user.addresses[0].isDefault = true;
    }
    await user.save();
    return res.json(user.addresses);
  } catch (err) {
    return next(err);
  }
});

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const items = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(50);
    return res.json(items);
  } catch (err) {
    return next(err);
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    const item = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { isRead: true },
      { new: true },
    );
    if (!item) return res.status(404).json({ statusCode: 404, message: 'Notification not found.' });
    return res.json(item);
  } catch (err) {
    return next(err);
  }
});

router.patch('/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user.id, isRead: false }, { isRead: true });
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
