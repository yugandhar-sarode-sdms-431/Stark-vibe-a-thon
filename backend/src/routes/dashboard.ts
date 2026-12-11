import { Router } from 'express';
import type { DB } from '../db/connection.js';
import { getDashboard } from '../services/dashboard.js';
import { localNow } from '../services/time.js';

export function dashboardRouter(db: DB) {
  const router = Router();
  router.get('/', (_req, res) => {
    res.json(getDashboard(db, localNow()));
  });
  return router;
}
