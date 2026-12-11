import crypto from 'node:crypto';
import { turnTime } from '../config/restaurant.js';
import type { DB } from '../db/connection.js';
import type { ReservationRow, ReservationStatus, TableRow } from '../db/schema.js';
import type { AuthUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import type { BookingInput, StatusInput, WalkInInput } from '../schemas/reservations.js';
import { assertBookableSlot, freeTables, largestCapacity, loadBlocks, loadTables } from './availability.js';
import { seatContext, seatProblem } from './seating.js';
import { stamp, toHHMM, toMin, type Now } from './time.js';

const TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  waiting: ['seated', 'cancelled'],
  booked: ['seated', 'cancelled', 'no_show'],
  seated: ['completed'],
  completed: [],
  cancelled: [],
  no_show: [],
};

const STATUS_LABEL: Record<ReservationStatus, string> = {
  waiting: 'waiting',
  booked: 'booked',
  seated: 'seated',
  completed: 'completed',
  cancelled: 'cancelled',
  no_show: 'no-show',
};

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type NewReservation = Omit<ReservationRow, 'id' | 'ref_code' | 'created_at' | 'updated_at' | 'table_label' | 'table_zone'>;

export function newRefCode(db: DB): string {
  const taken = db.prepare('SELECT 1 FROM reservations WHERE ref_code = ?');
  for (;;) {
    const code = `DS-${Array.from(crypto.randomBytes(4), (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join('')}`;
    if (!taken.get(code)) return code;
  }
}

export function insertReservation(db: DB, r: NewReservation): string {
  const id = crypto.randomUUID();
  const ts = new Date().toISOString();
  db.prepare(
    `INSERT INTO reservations (id, ref_code, customer_id, guest_name, guest_phone, party_size, date, start_time, duration_min,
      table_id, status, source, occasion, special_requests, quoted_wait_min, seated_at, completed_at, created_by, created_at, updated_at)
     VALUES (@id, @ref_code, @customer_id, @guest_name, @guest_phone, @party_size, @date, @start_time, @duration_min,
      @table_id, @status, @source, @occasion, @special_requests, @quoted_wait_min, @seated_at, @completed_at, @created_by, @created_at, @updated_at)`,
  ).run({ ...r, id, ref_code: newRefCode(db), created_at: ts, updated_at: ts });
  return id;
}

export const getReservation = (db: DB, id: string) =>
  db.prepare('SELECT * FROM reservation_list WHERE id = ?').get(id) as ReservationRow | undefined;

const startsAfterNow = (r: ReservationRow, now: Now) => r.date > now.date || (r.date === now.date && toMin(r.start_time) > now.min);

export function createBooking(db: DB, input: BookingInput, user: AuthUser, now: Now): ReservationRow {
  const staff = user.role !== 'customer';
  const guestName = input.guestName ?? (staff ? undefined : user.name);
  const guestPhone = input.guestPhone ?? (staff ? undefined : (user.phone ?? undefined));
  const missing = [
    !guestName && { field: 'guestName', message: 'Guest name is required' },
    !guestPhone && { field: 'guestPhone', message: 'A 10-digit mobile number is required' },
  ].filter(Boolean);
  if (missing.length) throw new HttpError(400, 'Please check the highlighted fields', missing);
  assertBookableSlot(input.date, input.time, input.partySize, now);
  const duration = turnTime(input.partySize);

  const book = db.transaction(() => {
    const tables = loadTables(db);
    const [table] = freeTables(tables, loadBlocks(db, input.date, now), { partySize: input.partySize, start: toMin(input.time), duration });
    if (!table) {
      const largest = largestCapacity(tables);
      throw new HttpError(
        409,
        input.partySize > largest
          ? `Our largest table seats ${largest}. Call us for group events.`
          : `No table for ${input.partySize} at ${input.time}. Please pick another time.`,
      );
    }
    return insertReservation(db, {
      customer_id: staff ? null : user.id,
      guest_name: guestName!,
      guest_phone: guestPhone!,
      party_size: input.partySize,
      date: input.date,
      start_time: input.time,
      duration_min: duration,
      table_id: table.id,
      status: 'booked',
      source: staff ? 'phone' : 'online',
      occasion: input.occasion ?? 'none',
      special_requests: input.specialRequests ?? null,
      quoted_wait_min: null,
      seated_at: null,
      completed_at: null,
      created_by: user.id,
    });
  });
  return getReservation(db, book.immediate())!;
}

export function createWalkIn(db: DB, input: WalkInInput, user: AuthUser, now: Now): ReservationRow {
  const largest = largestCapacity(loadTables(db));
  if (input.partySize > largest) throw new HttpError(409, `Our largest table seats ${largest}`);
  const id = insertReservation(db, {
    customer_id: null,
    guest_name: input.guestName,
    guest_phone: input.guestPhone,
    party_size: input.partySize,
    date: now.date,
    start_time: toHHMM(now.min),
    duration_min: turnTime(input.partySize),
    table_id: null,
    status: 'waiting',
    source: 'walk_in',
    occasion: 'none',
    special_requests: input.specialRequests ?? null,
    quoted_wait_min: input.quotedWaitMin ?? null,
    seated_at: null,
    completed_at: null,
    created_by: user.id,
  });
  return getReservation(db, id)!;
}

function seat(db: DB, r: ReservationRow, tableId: string | undefined, now: Now) {
  if (r.date !== now.date) throw new HttpError(409, "Only today's reservations can be seated");
  const targetId = tableId ?? r.table_id;
  if (!targetId) throw new HttpError(400, 'Choose a table for this party', [{ field: 'tableId', message: 'Choose a table' }]);
  const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(targetId) as TableRow | undefined;
  if (!table) throw new HttpError(404, 'Table not found');
  const problem = seatProblem(table, r, seatContext(db, now));
  if (problem) throw new HttpError(409, problem);
  db.prepare(`UPDATE reservations SET status = 'seated', table_id = ?, seated_at = ?, updated_at = ? WHERE id = ?`).run(
    table.id,
    stamp(now.date, now.min),
    new Date().toISOString(),
    r.id,
  );
}

export function changeStatus(db: DB, id: string, input: StatusInput, user: AuthUser, now: Now): ReservationRow {
  const run = db.transaction(() => {
    const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id) as ReservationRow | undefined;
    if (!r) throw new HttpError(404, 'Reservation not found');
    if (user.role === 'customer') {
      if (r.customer_id !== user.id) throw new HttpError(403, 'You can only manage your own reservations');
      if (input.status !== 'cancelled') throw new HttpError(403, 'You can only cancel your booking');
    }
    if (!TRANSITIONS[r.status].includes(input.status)) {
      throw new HttpError(409, `A ${STATUS_LABEL[r.status]} reservation can't be marked ${STATUS_LABEL[input.status]}`);
    }
    const ts = new Date().toISOString();
    if (input.status === 'seated') return seat(db, r, input.tableId, now);
    if (input.status === 'completed') {
      db.prepare(`UPDATE reservations SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ?`).run(stamp(now.date, now.min), ts, id);
      if (r.table_id) db.prepare(`UPDATE tables SET state = 'cleaning', updated_at = ? WHERE id = ? AND state = 'available'`).run(ts, r.table_id);
      return;
    }
    if (input.status === 'no_show' && startsAfterNow(r, now)) throw new HttpError(409, 'You can mark a no-show only after the booking time');
    if (user.role === 'customer' && !startsAfterNow(r, now)) {
      throw new HttpError(409, 'This booking has already started. Please call the restaurant');
    }
    db.prepare('UPDATE reservations SET status = ?, updated_at = ? WHERE id = ?').run(input.status, ts, id);
  });
  run.immediate();
  return getReservation(db, id)!;
}
