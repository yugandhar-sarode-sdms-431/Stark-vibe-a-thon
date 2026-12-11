import { Router } from 'express';
import type { DB } from '../db/connection.js';
import type { TableRow } from '../db/schema.js';
import { HttpError } from '../middleware/errorHandler.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { tableSchema, tableStateSchema } from '../schemas/tables.js';
import { isOccupied, setTableState } from '../services/seating.js';
import { localNow } from '../services/time.js';
import { crudRouter } from './crudRouter.js';

export function tablesRouter(db: DB) {
  const router = Router();
  const upcoming = db.prepare(
    `SELECT COUNT(*) AS n, MAX(party_size) AS largest FROM reservations
     WHERE table_id = ? AND status IN ('booked', 'seated') AND date >= ?`,
  );
  const upcomingFor = (tableId: string) => upcoming.get(tableId, localNow().date) as { n: number; largest: number | null };

  router.patch('/:id/state', requireRole('admin', 'host'), validate(tableStateSchema), (req, res) => {
    res.json(setTableState(db, req.params.id, req.body.state, req.user!));
  });

  router.use(
    crudRouter<TableRow>(db, {
      table: 'tables',
      label: 'Table',
      schema: tableSchema,
      searchable: ['label', 'notes'],
      filterable: ['zone', 'state'],
      sortable: ['label', 'zone', 'capacity', 'state', 'created_at'],
      sortExpr: { label: 'length(label), label' },
      defaultSort: 'label:asc',
      roles: { read: ['admin', 'host'], write: ['admin'] },
      beforeUpdate: (table, data) => {
        const { largest } = upcomingFor(table.id);
        if (typeof data.capacity === 'number' && largest && data.capacity < largest) {
          throw new HttpError(409, `${table.label} has upcoming bookings for ${largest} guests. Keep capacity at ${largest} or more`);
        }
        if (data.state === 'out_of_service' && table.state !== 'out_of_service' && isOccupied(db, table.id)) {
          throw new HttpError(409, `${table.label} is occupied. Complete the party first`);
        }
      },
      beforeDelete: (table) => {
        const { n } = upcomingFor(table.id);
        if (n) {
          throw new HttpError(409, `${table.label} has ${n} upcoming reservation${n === 1 ? '' : 's'}. Set it out of service instead`, {
            upcoming: n,
          });
        }
      },
    }),
  );

  return router;
}
