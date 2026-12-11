import { Router } from 'express';
import type { DB } from '../db/connection.js';
import { suggestQuery } from '../schemas/reservations.js';
import { getFloor, seatOptions } from '../services/seating.js';
import { localNow } from '../services/time.js';

export function serviceRouter(db: DB) {
  const router = Router();
  router.get('/floor', (_req, res) => {
    res.json(getFloor(db, localNow()));
  });
  router.get('/suggest', (req, res) => {
    res.json(seatOptions(db, suggestQuery.parse(req.query), localNow()));
  });
  return router;
}
