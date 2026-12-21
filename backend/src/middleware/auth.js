import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from './error.js';

export const signToken = (userId) => jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: '7d' });

export function requireAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Login required'));
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: Number(payload.sub) };
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
}
