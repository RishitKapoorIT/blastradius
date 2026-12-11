import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

function unauthorized(message = 'Authentication required') {
  const err = new Error(message);
  err.status = 401;
  return err;
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (!header || !/^bearer\s+/i.test(header)) {
    return next(unauthorized('Missing or invalid Authorization header'));
  }

  const token = header.replace(/^bearer\s+/i, '').trim();
  if (!token) {
    return next(unauthorized('Missing authentication token'));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) {
      return next(unauthorized('User no longer exists'));
    }
    req.user = user;
    return next();
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Authentication token has expired'
        : 'Invalid authentication token';
    return next(unauthorized(message));
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || roles.length === 0 || !roles.includes(req.user.role)) {
      const err = new Error('Insufficient permissions');
      err.status = 403;
      return next(err);
    }
    return next();
  };
}
