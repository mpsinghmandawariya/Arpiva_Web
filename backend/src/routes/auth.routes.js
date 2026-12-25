import argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { PasswordResetToken, RefreshToken } from '../models/Misc.js';
import { User } from '../models/User.js';
import { parseLatLngPair } from '../utils/geo.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.VITEST ? 500 : 60,
  standardHeaders: true,
  legacyHeaders: false,
});

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  mobile: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Mobile number must be 10-15 digits.')
    .optional()
    .or(z.literal('')),
  password: z.string().regex(PASSWORD_REGEX, 'Password must be 8-72 chars with uppercase, lowercase, and a number.'),
  role: z.enum(['DONOR', 'NGO', 'PICKER', 'ADMIN']).optional(),
  city: z.string().trim().max(120).optional(),
  latitude: z.union([z.number(), z.string()]).optional(),
  longitude: z.union([z.number(), z.string()]).optional(),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your registered email address or mobile number.'),
  password: z.string().min(1, 'Password is required.'),
});

function hashToken(raw) {
  return createHash('sha256').update(raw).digest('hex');
}

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile ?? null,
    role: user.role,
    active: user.active,
    emailVerified: user.emailVerified,
    profile: user.profile ?? { language: 'English' },
    addresses: user.addresses ?? [],
    createdAt: user.createdAt,
  };
}

async function issueSession(user) {
  const familyId = randomUUID();
  const rawRefresh = randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + env.jwtRefreshExpiresDays * 86400 * 1000);
  await RefreshToken.create({
    userId: user._id,
    familyId,
    tokenHash: hashToken(rawRefresh),
    expiresAt,
  });
  const accessToken = jwt.sign(
    { sub: user._id.toString(), email: user.email, role: user.role },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn },
  );
  return { user: sanitizeUser(user), accessToken, refreshToken: rawRefresh };
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const dto = registerSchema.parse(req.body);
    if (dto.role === 'ADMIN') {
      return res.status(403).json({ statusCode: 403, message: 'Administrator accounts cannot be created publicly.' });
    }
    const regCoords = parseLatLngPair(dto.latitude, dto.longitude);
    if (regCoords.provided && !regCoords.valid) {
      return res.status(400).json({ statusCode: 400, message: 'Invalid latitude/longitude coordinates.' });
    }
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const user = await User.create({
      fullName: dto.fullName,
      email: dto.email.toLowerCase(),
      mobile: dto.mobile || undefined,
      passwordHash,
      role: dto.role ?? 'DONOR',
      profile: {
        language: 'English',
        ...(dto.city ? { city: dto.city } : {}),
        ...(regCoords.valid ? { latitude: regCoords.lat, longitude: regCoords.lng } : {}),
      },
    });
    const session = await issueSession(user);
    return res.status(201).json(session);
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const dto = loginSchema.parse(req.body);
    const identifier = dto.identifier.trim();
    const user = await User.findOne({
      $or: [{ email: identifier.toLowerCase() }, { mobile: identifier }],
    });
    if (!user || !user.active) {
      return res.status(401).json({ statusCode: 401, message: 'Invalid credentials.' });
    }
    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      return res.status(401).json({ statusCode: 401, message: 'Invalid credentials.' });
    }
    const session = await issueSession(user);
    return res.status(200).json(session);
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = String(req.body?.refreshToken || '');
    if (!rawRefresh) {
      return res.status(401).json({ statusCode: 401, message: 'Refresh token is required.' });
    }
    const tokenHash = hashToken(rawRefresh);
    const stored = await RefreshToken.findOne({ tokenHash });
    if (!stored) {
      return res.status(401).json({ statusCode: 401, message: 'Invalid refresh token.' });
    }
    const now = new Date();
    if (stored.revokedAt !== null) {
      await RefreshToken.updateMany({ familyId: stored.familyId, revokedAt: null }, { revokedAt: now });
      return res.status(401).json({ statusCode: 401, message: 'Refresh token reuse detected. Please sign in again.' });
    }
    const user = await User.findById(stored.userId);
    if (stored.expiresAt <= now || !user || !user.active) {
      await RefreshToken.updateOne({ _id: stored._id, revokedAt: null }, { revokedAt: now });
      return res.status(401).json({ statusCode: 401, message: 'Refresh session has expired.' });
    }

    const claimed = await RefreshToken.findOneAndUpdate(
      { _id: stored._id, revokedAt: null },
      { revokedAt: now },
      { new: true },
    );
    if (!claimed) {
      await RefreshToken.updateMany({ familyId: stored.familyId, revokedAt: null }, { revokedAt: now });
      return res.status(401).json({ statusCode: 401, message: 'Refresh token reuse detected. Please sign in again.' });
    }

    const nextRaw = randomBytes(48).toString('base64url');
    const nextDoc = await RefreshToken.create({
      userId: user._id,
      familyId: stored.familyId,
      tokenHash: hashToken(nextRaw),
      expiresAt: new Date(Date.now() + env.jwtRefreshExpiresDays * 86400 * 1000),
    });
    await RefreshToken.updateOne({ _id: stored._id }, { replacedByTokenId: nextDoc._id });

    const accessToken = jwt.sign(
      { sub: user._id.toString(), email: user.email, role: user.role },
      env.jwtAccessSecret,
      { expiresIn: env.jwtAccessExpiresIn },
    );
    return res.status(200).json({ user: sanitizeUser(user), accessToken, refreshToken: nextRaw });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = String(req.body?.refreshToken || '');
    if (rawRefresh) {
      await RefreshToken.updateMany(
        { tokenHash: hashToken(rawRefresh), revokedAt: null },
        { revokedAt: new Date() },
      );
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ statusCode: 401, message: 'User not found.' });
    return res.json(sanitizeUser(user));
  } catch (err) {
    return next(err);
  }
});

router.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const user = identifier
      ? await User.findOne({ $or: [{ email: identifier.toLowerCase() }, { mobile: identifier }] })
      : null;

    const base = {
      message: 'If a matching active account exists, password reset instructions have been prepared.',
      deliveryChannel: 'development-preview-only',
      externalDeliveryConfigured: false,
      note: 'No external SMS/email provider is configured in this MVP environment.',
    };

    if (!user || !user.active) {
      return res.status(200).json(base);
    }

    const rawReset = randomBytes(24).toString('hex');
    await PasswordResetToken.updateMany({ userId: user._id, usedAt: null }, { usedAt: new Date() });
    await PasswordResetToken.create({
      userId: user._id,
      tokenHash: hashToken(rawReset),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    return res.status(200).json({
      ...base,
      ...(env.allowDevResetPreview ? { devOnlyResetToken: rawReset } : {}),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!PASSWORD_REGEX.test(newPassword)) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Password must be 8-72 chars with uppercase, lowercase, and a number.',
      });
    }
    const record = await PasswordResetToken.findOne({ tokenHash: hashToken(token) });
    if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
      return res.status(401).json({ statusCode: 401, message: 'Invalid or expired password reset token.' });
    }
    const user = await User.findById(record.userId);
    if (!user || !user.active) {
      return res.status(401).json({ statusCode: 401, message: 'Invalid or expired password reset token.' });
    }
    user.passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await user.save();
    await PasswordResetToken.updateOne({ _id: record._id }, { usedAt: new Date() });
    await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
