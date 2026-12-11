import { RESTAURANT, lastSeating, turnTime } from '../config/restaurant.js';
import type { DB } from '../db/connection.js';
import type { ReservationRow, TableRow, TableState } from '../db/schema.js';
import type { AuthUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import type { SuggestQuery } from '../schemas/reservations.js';
import { freeTables, loadBlocks, loadTables, overlaps, type Block, type FitQuery } from './availability.js';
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

const closeMin = (partySize: number) => lastSeating(partySize) + turnTime(partySize);

export const formatSpan = (min: number) =>
  min < 60 ? `${min}m` : `${Math.floor(min / 60)}h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}m` : ''}`;

export interface Suggestion {
  id: string;
  label: string;
  zone: string;
  capacity: number;
  free_until: string | null;
  free_min: number;
  assigned: boolean;
  reason: string;
}

export function suggestTables(tables: TableRow[], blocks: Block[], q: FitQuery & { assignedId?: string | null }): Suggestion[] {
  const close = closeMin(q.partySize);
  return freeTables(tables, blocks, q)
    .map((t) => {
      const starts = blocks.filter((b) => b.tableId === t.id && b.reservationId !== q.excludeId && b.start >= q.start).map((b) => b.start);
      const next = starts.length ? Math.min(...starts) : null;
      const freeMin = (next ?? close) - q.start;
      const spare = t.capacity - q.partySize;
      const fit = spare === 0 ? 'Exact fit' : `${spare} spare seat${spare === 1 ? '' : 's'}`;
      const free = next === null ? 'free until close' : `free for ${formatSpan(freeMin)}`;
      return {
        id: t.id,
        label: t.label,
        zone: t.zone,
        capacity: t.capacity,
        free_until: next === null ? null : toHHMM(next),
        free_min: freeMin,
        assigned: t.id === q.assignedId,
        reason: `${fit} · ${free} · ${t.zone}`,
      };
    })
    .sort((a, b) => a.capacity - b.capacity || b.free_min - a.free_min);
}

export function estimateWait(tables: TableRow[], blocks: Block[], partySize: number, now: Now) {
  const duration = turnTime(partySize);
  let best: { at: number; table: TableRow } | null = null;
  for (const t of tables) {
    if (t.state === 'out_of_service' || t.capacity < partySize) continue;
    const own = blocks.filter((b) => b.tableId === t.id);
    const current = own.find((b) => b.start <= now.min && b.end > now.min);
    const at = current ? current.end : t.state === 'cleaning' ? now.min + RESTAURANT.bufferMin : now.min;
    if (at > lastSeating(partySize)) continue;
    if (own.some((b) => b !== current && overlaps(at, at + duration + RESTAURANT.bufferMin, b.start, b.end))) continue;
    if (!best || at < best.at || (at === best.at && t.capacity < best.table.capacity)) best = { at, table: t };
  }
  if (!best) return { minutes: null, tableLabel: null, reason: `No table for ${partySize} frees up in time today` };
  const minutes = best.at - now.min;
  return {
    minutes,
    tableLabel: best.table.label,
    reason: minutes === 0 ? `${best.table.label} is free now` : `${best.table.label} frees at about ${toHHMM(best.at)}`,
  };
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
  const later = !q.reservationId && q.date !== undefined && q.time !== undefined;
  const ctx = seatContext(db, now);
  const tables = later
    ? loadTables(db)
    : loadTables(db).filter((t) => t.state === 'available' && !ctx.occupied.has(t.id));
  const ranked = suggestTables(tables, later ? loadBlocks(db, q.date!, now) : ctx.blocks, {
    partySize: party.party_size,
    start: later ? toMin(q.time!) : now.min,
    duration: party.duration_min,
    excludeId: party.id,
    assignedId: party.table_id,
  });
  return { partySize: party.party_size, durationMin: party.duration_min, suggestions: ranked.slice(0, 3), others: ranked.slice(3) };
}

export function waitEstimate(db: DB, partySize: number, now: Now) {
  return estimateWait(loadTables(db), loadBlocks(db, now.date, now), partySize, now);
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
      freesInMin: current ? current.duration_min + RESTAURANT.bufferMin - minutesSince(current.seated_at!, now) : null,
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
