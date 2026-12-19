import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ statusCode: 401, message: 'Authentication required.' });
    }
    const payload = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(payload.sub).select('id email role fullName active');
    if (!user || !user.active) {
      return res.status(401).json({ statusCode: 401, message: 'Authentication session is no longer valid.' });
    }
    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    };
    return next();
  } catch {
    return res.status(401).json({ statusCode: 401, message: 'Invalid or expired access token.' });
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ statusCode: 401, message: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ statusCode: 403, message: 'Insufficient permissions for this resource.' });
    }
    return next();
  };
}
