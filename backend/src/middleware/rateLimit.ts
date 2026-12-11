import { rateLimit } from 'express-rate-limit';

export const loginRateLimit = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many failed login attempts. Please wait 15 minutes and try again.', details: null },
  });
