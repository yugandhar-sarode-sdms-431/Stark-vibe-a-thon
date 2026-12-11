import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import type { DB } from '../db/connection.js';
import { requireAuth, signToken, type AuthUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { loginRateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from '../schemas/auth.js';

const DUMMY_HASH = bcrypt.hashSync('seatwise-timing-guard', 10);

export function authRouter(db: DB) {
  const router = Router();
  const findByEmail = db.prepare('SELECT id, name, email, phone, role, password_hash FROM users WHERE email = ?');

  router.post('/register', validate(registerSchema), async (req, res) => {
    const input = req.body as RegisterInput;
    if (findByEmail.get(input.email)) {
      throw new HttpError(409, 'An account with this email already exists', [{ field: 'email', message: 'Already registered. Try logging in' }]);
    }
    const user: AuthUser = { id: crypto.randomUUID(), name: input.name, email: input.email, phone: input.phone ?? null, role: 'customer' };
    const ts = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, name, email, phone, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'customer', ?, ?)`,
    ).run(user.id, user.name, user.email, user.phone, await bcrypt.hash(input.password, 10), ts, ts);
    res.status(201).json({ token: signToken(user), user });
  });

  router.post('/login', loginRateLimit(), validate(loginSchema), async (req, res) => {
    const input = req.body as LoginInput;
    const row = findByEmail.get(input.email) as (AuthUser & { password_hash: string }) | undefined;
    const valid = await bcrypt.compare(input.password, row?.password_hash ?? DUMMY_HASH);
    if (!row || !valid) throw new HttpError(401, 'Invalid email or password');
    const { password_hash: _hash, ...user } = row;
    res.json({ token: signToken(user), user });
  });

  router.get('/me', requireAuth(db), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
