import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { DB } from '../db/connection.js';
import type { Role } from '../db/schema.js';
import { HttpError } from './errorHandler.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const EXPIRED = 'Your session expired. Please log in again.';

export function signToken(user: AuthUser): string {
  return jwt.sign({ role: user.role, name: user.name }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.accessTokenExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function requireAuth(db: DB): RequestHandler {
  const findUser = db.prepare('SELECT id, name, email, phone, role FROM users WHERE id = ?');
  return (req, _res, next) => {
    const header = req.headers.authorization ?? '';
    if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Please log in to continue');
    let userId: string | undefined;
    try {
      userId = (jwt.verify(header.slice(7), env.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload).sub;
    } catch {
      throw new HttpError(401, EXPIRED);
    }
    const user = userId ? (findUser.get(userId) as AuthUser | undefined) : undefined;
    if (!user) throw new HttpError(401, EXPIRED);
    req.user = user;
    next();
  };
}
