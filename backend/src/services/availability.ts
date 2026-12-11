import { RESTAURANT, lastSeating, turnTime } from '../config/restaurant.js';
import type { DB } from '../db/connection.js';
import type { ReservationRow, TableRow } from '../db/schema.js';
import { HttpError } from '../middleware/errorHandler.js';
import { addDays, stampMin, toHHMM, toMin, type Now } from './time.js';

export interface Block {
  reservationId: string;
  tableId: string;
  start: number;
  end: number;
  label: string;
}

export interface Slot {
  time: string;
  available: boolean;
  reason: string | null;
}

export interface FitQuery {
  partySize: number;
  start: number;
  duration: number;
  excludeId?: string;
}

export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

export const loadTables = (db: DB) => db.prepare('SELECT * FROM tables ORDER BY length(label), label').all() as TableRow[];

export const largestCapacity = (tables: TableRow[]) =>
  Math.max(0, ...tables.filter((t) => t.state !== 'out_of_service').map((t) => t.capacity));

export function toBlock(r: ReservationRow, now: Now): Block {
  const seated = r.status === 'seated' && r.seated_at !== null;
  const start = seated ? stampMin(r.seated_at!) : toMin(r.start_time);
  const expectedEnd = start + r.duration_min;
  const end = (seated && r.date === now.date ? Math.max(expectedEnd, now.min) : expectedEnd) + RESTAURANT.bufferMin;
  return { reservationId: r.id, tableId: r.table_id!, start, end, label: `${r.guest_name} (${r.party_size}) at ${r.start_time}` };
}

export function loadBlocks(db: DB, date: string, now: Now): Block[] {
  const rows = db
    .prepare(`SELECT * FROM reservations WHERE date = ? AND table_id IS NOT NULL AND status IN ('booked', 'seated')`)
    .all(date) as ReservationRow[];
  return rows.map((r) => toBlock(r, now));
}

export function freeTables(tables: TableRow[], blocks: Block[], q: FitQuery): TableRow[] {
  const end = q.start + q.duration + RESTAURANT.bufferMin;
  return tables
    .filter((t) => t.state !== 'out_of_service' && t.capacity >= q.partySize)
    .filter((t) => !blocks.some((b) => b.tableId === t.id && b.reservationId !== q.excludeId && overlaps(q.start, end, b.start, b.end)))
    .sort((a, b) => a.capacity - b.capacity);
}

const fieldError = (field: string, message: string) => [{ field, message }];

export function assertBookingDate(date: string, now: Now) {
  const last = addDays(now.date, RESTAURANT.bookingWindowDays);
  if (date < now.date) throw new HttpError(400, 'That date has already passed', fieldError('date', 'Pick today or a later date'));
  if (date > last) {
    throw new HttpError(400, `We take bookings up to ${RESTAURANT.bookingWindowDays} days ahead`, fieldError('date', `Pick a date up to ${last}`));
  }
}

export function assertBookableSlot(date: string, time: string, partySize: number, now: Now) {
  assertBookingDate(date, now);
  const min = toMin(time);
  const last = lastSeating(partySize);
  if (min % RESTAURANT.slotMin !== 0) throw new HttpError(400, 'Pick a time in 15-minute steps', fieldError('time', 'Use :00, :15, :30 or :45'));
  if (min < RESTAURANT.openMin || min > last) {
    throw new HttpError(
      400,
      `Parties of ${partySize} can be seated from ${toHHMM(RESTAURANT.openMin)} to ${toHHMM(last)}`,
      fieldError('time', 'Outside opening hours'),
    );
  }
  if (date === now.date && min <= now.min) throw new HttpError(400, 'That time has already passed', fieldError('time', 'Pick a later time'));
}

export function getAvailability(db: DB, date: string, partySize: number, now: Now): Slot[] {
  assertBookingDate(date, now);
  const tables = loadTables(db);
  const blocks = loadBlocks(db, date, now);
  const duration = turnTime(partySize);
  const largest = largestCapacity(tables);
  const slots: Slot[] = [];
  for (let min = RESTAURANT.openMin; min <= lastSeating(partySize); min += RESTAURANT.slotMin) {
    if (date === now.date && min <= now.min) continue;
    const reason =
      partySize > largest
        ? `Our largest table seats ${largest}. Call us for group events.`
        : freeTables(tables, blocks, { partySize, start: min, duration }).length
          ? null
          : 'Fully booked for this party size';
    slots.push({ time: toHHMM(min), available: reason === null, reason });
  }
  return slots;
}
