import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, language: u.language, verification: u.verification });

router.post('/register', loginLimiter, asyncHandler(async (req, res) => {
  const { name, email, password, language } = req.body || {};
  if (typeof name !== 'string' || name.trim().length < 2) throw new HttpError(400, 'Name is too short');
  if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Invalid email');
  if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'Password must have at least 8 characters');
  const hash = await bcrypt.hash(password, 10);
  const lang = language === 'en' ? 'en' : 'ru';
  const { rows } = await query(
    'INSERT INTO users (name, email, password_hash, language) VALUES ($1, $2, $3, $4) RETURNING *',
    [name.trim(), email.trim().toLowerCase(), hash, lang],
  );
  res.status(201).json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
}));

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'Email and password are required');
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email.trim().toLowerCase()]);
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Wrong email or password');
  res.json({ token: signToken(user.id), user: publicUser(user) });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new HttpError(401, 'User not found');
  res.json({ user: publicUser(rows[0]) });
}));

router.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const language = req.body?.language === 'en' ? 'en' : 'ru';
  const { rows } = await query('UPDATE users SET language = $1 WHERE id = $2 RETURNING *', [language, req.user.id]);
  res.json({ user: publicUser(rows[0]) });
}));

export default router;
