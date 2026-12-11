import { Router } from 'express';
import type { DB } from '../db/connection.js';
import { availabilityQuery } from '../schemas/reservations.js';
import { getAvailability } from '../services/availability.js';
import { localNow } from '../services/time.js';

export function availabilityRouter(db: DB) {
  const router = Router();
  router.get('/', (req, res) => {
    const q = availabilityQuery.parse(req.query);
    res.json(getAvailability(db, q.date, q.partySize, localNow()));
  });
  return router;
}
