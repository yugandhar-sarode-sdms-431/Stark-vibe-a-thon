import { RESTAURANT, turnTime } from '../config/restaurant.js';
import type { DB } from '../db/connection.js';
import type { ReservationRow, TableRow, TableState } from '../db/schema.js';
import type { AuthUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import type { SuggestQuery } from '../schemas/reservations.js';
import { loadBlocks, loadTables, overlaps, type Block } from './availability.js';
import { minutesSince, toHHMM, toMin, type Now } from './time.js';

export type FloorStatus = 'available' | 'reserved_soon' | 'occupied' | 'cleaning' | 'out_of_service';

export interface Party {
  id?: string;
  party_size: number;
  duration_min: number;
  table_id?: string | null;
}

export interface SeatContext {
  blocks: Block[];
  occupied: Set<string>;
  now: Now;
}

export const isLate = (r: ReservationRow, now: Now) =>
  r.status === 'booked' && r.date === now.date && now.min - toMin(r.start_time) >= RESTAURANT.lateAfterMin;

export const isOccupied = (db: DB, tableId: string) =>
  Boolean(db.prepare(`SELECT 1 FROM reservations WHERE table_id = ? AND status = 'seated'`).get(tableId));

export function seatContext(db: DB, now: Now): SeatContext {
  const rows = db.prepare(`SELECT table_id FROM reservations WHERE status = 'seated' AND table_id IS NOT NULL`).all() as {
    table_id: string;
  }[];
  return { blocks: loadBlocks(db, now.date, now), occupied: new Set(rows.map((r) => r.table_id)), now };
}

export function seatProblem(table: TableRow, party: Party, ctx: SeatContext): string | null {
  if (table.state === 'out_of_service') return `${table.label} is out of service`;
  if (ctx.occupied.has(table.id)) return `${table.label} is occupied`;
  if (table.state === 'cleaning') return `${table.label} is being cleaned. Mark it ready first`;
  if (table.capacity < party.party_size) return `${table.label} seats only ${table.capacity}`;
  const end = ctx.now.min + party.duration_min + RESTAURANT.bufferMin;
  const clash = ctx.blocks.find(
    (b) => b.tableId === table.id && b.reservationId !== party.id && overlaps(ctx.now.min, end, b.start, b.end),
  );
  return clash ? `${table.label} is held for ${clash.label}` : null;
}

function nextBookingStart(tableId: string, ctx: SeatContext, excludeId?: string): number | null {
  const starts = ctx.blocks
    .filter((b) => b.tableId === tableId && b.reservationId !== excludeId && b.start >= ctx.now.min)
    .map((b) => b.start);
  return starts.length ? Math.min(...starts) : null;
}

export function seatOptions(db: DB, q: SuggestQuery, now: Now) {
  let party: Party;
  if (q.reservationId) {
    const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(q.reservationId) as ReservationRow | undefined;
    if (!r) throw new HttpError(404, 'Reservation not found');
    party = r;
  } else {
    party = { party_size: q.partySize!, duration_min: turnTime(q.partySize!) };
  }
  const ctx = seatContext(db, now);
  const options = loadTables(db)
    .filter((t) => !seatProblem(t, party, ctx))
    .map((t) => {
      const next = nextBookingStart(t.id, ctx, party.id);
      return {
        id: t.id,
        label: t.label,
        zone: t.zone,
        capacity: t.capacity,
        free_until: next === null ? null : toHHMM(next),
        assigned: t.id === party.table_id,
      };
    })
    .sort((a, b) => Number(b.assigned) - Number(a.assigned) || a.capacity - b.capacity);
  return { partySize: party.party_size, durationMin: party.duration_min, options };
}

function floorStatus(table: TableRow, occupied: boolean, next: ReservationRow | null, now: Now): FloorStatus {
  if (occupied) return 'occupied';
  if (table.state !== 'available') return table.state;
  if (next && toMin(next.start_time) - now.min <= RESTAURANT.reservedSoonMin) return 'reserved_soon';
  return 'available';
}

export function getFloor(db: DB, now: Now) {
  const tables = loadTables(db);
  const seated = db.prepare(`SELECT * FROM reservation_list WHERE status = 'seated'`).all() as ReservationRow[];
  const today = db
    .prepare(`SELECT * FROM reservation_list WHERE date = ? AND status IN ('booked', 'waiting') ORDER BY start_time, created_at`)
    .all(now.date) as ReservationRow[];
  const upcoming = today
    .filter((r) => r.status === 'booked')
    .map((r) => ({ ...r, late: isLate(r, now), minutes_until: toMin(r.start_time) - now.min }));
  const waitlist = today
    .filter((r) => r.status === 'waiting')
    .map((r) => ({ ...r, waited_min: Math.max(0, now.min - toMin(r.start_time)) }));

  const floor = tables.map((table) => {
    const current = seated.find((r) => r.table_id === table.id);
    const bookings = upcoming.filter((r) => r.table_id === table.id && toMin(r.start_time) + r.duration_min > now.min);
    const next = bookings[0] ?? null;
    return {
      ...table,
      status: floorStatus(table, Boolean(current), next, now),
      current: current ? { ...current, minutes_seated: minutesSince(current.seated_at!, now) } : null,
      next,
      bookings,
    };
  });

  return { now: { date: now.date, time: toHHMM(now.min) }, tables: floor, upcoming, waitlist };
}

export function setTableState(db: DB, id: string, state: TableState, user: AuthUser): TableRow {
  const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(id) as TableRow | undefined;
  if (!table) throw new HttpError(404, 'Table not found');
  if (user.role !== 'admin' && (state === 'out_of_service' || table.state === 'out_of_service')) {
    throw new HttpError(403, 'Only an admin can take tables in or out of service');
  }
  if (state === 'out_of_service' && isOccupied(db, id)) throw new HttpError(409, `${table.label} is occupied. Complete the party first`);
  db.prepare('UPDATE tables SET state = ?, updated_at = ? WHERE id = ?').run(state, new Date().toISOString(), id);
  return db.prepare('SELECT * FROM tables WHERE id = ?').get(id) as TableRow;
}
