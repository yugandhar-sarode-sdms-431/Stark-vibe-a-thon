import { Router } from 'express';
import type { DB } from '../db/connection.js';
import type { ReservationRow } from '../db/schema.js';
import { HttpError } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { bookingSchema, statusSchema, walkInSchema } from '../schemas/reservations.js';
import { changeStatus, createBooking, createWalkIn } from '../services/reservations.js';
import { localNow } from '../services/time.js';
import { crudRouter } from './crudRouter.js';

export function reservationsRouter(db: DB) {
  const router = Router();

  router.post('/', (req, res) => {
    const user = req.user!;
    if (req.body?.source === 'walk_in') {
      if (user.role === 'customer') throw new HttpError(403, 'Only staff can add walk-ins');
      res.status(201).json(createWalkIn(db, walkInSchema.parse(req.body), user, localNow()));
      return;
    }
    res.status(201).json(createBooking(db, bookingSchema.parse(req.body ?? {}), user, localNow()));
  });

  router.patch('/:id/status', validate(statusSchema), (req, res) => {
    res.json(changeStatus(db, req.params.id, req.body, req.user!, localNow()));
  });

  router.use(
    crudRouter<ReservationRow>(db, {
      table: 'reservations',
      view: 'reservation_list',
      label: 'Reservation',
      searchable: ['guest_name', 'guest_phone', 'ref_code'],
      filterable: ['date', 'status', 'source'],
      sortable: ['date', 'guest_name', 'party_size', 'status', 'created_at'],
      sortExpr: { date: 'date, start_time' },
      defaultSort: 'date:desc',
      roles: { read: ['admin', 'host', 'customer'], write: [] },
      scope: (user) => (user.role === 'customer' ? { where: 'customer_id = ?', params: [user.id] } : null),
    }),
  );

  return router;
}
