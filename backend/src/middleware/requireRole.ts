import type { RequestHandler } from 'express';
import type { Role } from '../db/schema.js';
import { HttpError } from './errorHandler.js';

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw new HttpError(401, 'Please log in to continue');
    if (!roles.includes(req.user.role)) throw new HttpError(403, "You don't have access to this");
    next();
  };
