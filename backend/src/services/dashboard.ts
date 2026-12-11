import { RESTAURANT } from '../config/restaurant.js';
import type { DB } from '../db/connection.js';
import type { ReservationRow } from '../db/schema.js';
import { loadTables } from './availability.js';
import { isLate } from './seating.js';
import { addDays, stampMin, toHHMM, toMin, type Now } from './time.js';

const guests = (rows: ReservationRow[]) => rows.reduce((total, r) => total + r.party_size, 0);
const percent = (part: number, whole: number, digits = 0) => (whole ? Number(((part / whole) * 100).toFixed(digits)) : 0);
const arrivalHour = (r: ReservationRow) => Math.floor((r.seated_at ? stampMin(r.seated_at) : toMin(r.start_time)) / 60);

export function getDashboard(db: DB, now: Now) {
  const today = db.prepare('SELECT * FROM reservation_list WHERE date = ?').all(now.date) as ReservationRow[];
  const seatedNow = db.prepare(`SELECT * FROM reservations WHERE status = 'seated'`).all() as ReservationRow[];
  const tables = loadTables(db).filter((t) => t.state !== 'out_of_service');
  const seats = tables.reduce((total, t) => total + t.capacity, 0);

  const served = today.filter((r) => r.status === 'seated' || r.status === 'completed');
  const booked = today.filter((r) => r.status === 'booked');
  const waiting = today.filter((r) => r.status === 'waiting');

  const history = db
    .prepare(
      `SELECT status, COUNT(*) AS n FROM reservations
       WHERE date BETWEEN ? AND ? AND source != 'walk_in' AND status IN ('completed', 'seated', 'no_show')
       GROUP BY status`,
    )
    .all(addDays(now.date, -30), now.date) as { status: string; n: number }[];
  const noShows = history.find((h) => h.status === 'no_show')?.n ?? 0;
  const due = history.reduce((total, h) => total + h.n, 0);

  const hours = [...served, ...booked].map(arrivalHour);
  const firstHour = Math.min(RESTAURANT.openMin / 60, ...hours);
  const lastHour = Math.max(RESTAURANT.closeMin / 60 - 1, ...hours);
  const coversByHour = [];
  for (let hour = firstHour; hour <= lastHour; hour++) {
    coversByHour.push({
      hour: toHHMM(hour * 60),
      served: guests(served.filter((r) => arrivalHour(r) === hour)),
      booked: guests(booked.filter((r) => arrivalHour(r) === hour)),
    });
  }

  const arrivals = booked
    .filter((r) => toMin(r.start_time) <= now.min + 60 && toMin(r.start_time) + r.duration_min > now.min)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
    .map((r) => ({ ...r, late: isLate(r, now) }));

  return {
    now: { date: now.date, time: toHHMM(now.min) },
    covers: { served: guests(served), expected: guests(booked) },
    occupancy: {
      pct: percent(guests(seatedNow), seats),
      guests: guests(seatedNow),
      seats,
      tablesOccupied: new Set(seatedNow.map((r) => r.table_id)).size,
      tablesTotal: tables.length,
    },
    waitlist: {
      count: waiting.length,
      longestWaitMin: waiting.length ? Math.max(...waiting.map((r) => Math.max(0, now.min - toMin(r.start_time)))) : 0,
    },
    noShow: { pct: percent(noShows, due, 1), noShows, total: due },
    coversByHour,
    arrivals,
  };
}
