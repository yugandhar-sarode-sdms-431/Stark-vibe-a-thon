import type { DB } from './connection.js';

export const ROLES = ['admin', 'host', 'customer'] as const;
export const ZONES = ['Window', 'Main Hall', 'Patio', 'Private'] as const;
export const TABLE_STATES = ['available', 'cleaning', 'out_of_service'] as const;
export const RESERVATION_STATUSES = ['waiting', 'booked', 'seated', 'completed', 'cancelled', 'no_show'] as const;
export const SOURCES = ['online', 'phone', 'walk_in'] as const;
export const OCCASIONS = ['none', 'birthday', 'anniversary', 'business'] as const;

export type Role = (typeof ROLES)[number];
export type Zone = (typeof ZONES)[number];
export type TableState = (typeof TABLE_STATES)[number];
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
export type Source = (typeof SOURCES)[number];
export type Occasion = (typeof OCCASIONS)[number];

export type UserRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  created_at: string;
  updated_at: string;
};

export type TableRow = {
  id: string;
  label: string;
  zone: Zone;
  capacity: number;
  state: TableState;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ReservationRow = {
  id: string;
  ref_code: string;
  customer_id: string | null;
  guest_name: string;
  guest_phone: string;
  party_size: number;
  date: string;
  start_time: string;
  duration_min: number;
  table_id: string | null;
  status: ReservationStatus;
  source: Source;
  occasion: Occasion;
  special_requests: string | null;
  quoted_wait_min: number | null;
  seated_at: string | null;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  table_label?: string | null;
  table_zone?: Zone | null;
};

const list = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');

const SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN (${list(ROLES)})),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tables (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL UNIQUE COLLATE NOCASE,
  zone TEXT NOT NULL CHECK (zone IN (${list(ZONES)})),
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 2 AND 12),
  state TEXT NOT NULL DEFAULT 'available' CHECK (state IN (${list(TABLE_STATES)})),
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  ref_code TEXT NOT NULL UNIQUE,
  customer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  party_size INTEGER NOT NULL CHECK (party_size BETWEEN 1 AND 10),
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  table_id TEXT REFERENCES tables(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN (${list(RESERVATION_STATUSES)})),
  source TEXT NOT NULL CHECK (source IN (${list(SOURCES)})),
  occasion TEXT NOT NULL DEFAULT 'none' CHECK (occasion IN (${list(OCCASIONS)})),
  special_requests TEXT,
  quoted_wait_min INTEGER,
  seated_at TEXT,
  completed_at TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reservations_date_table ON reservations(date, table_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_customer ON reservations(customer_id);

CREATE VIEW IF NOT EXISTS reservation_list AS
  SELECT r.*, t.label AS table_label, t.zone AS table_zone
  FROM reservations r LEFT JOIN tables t ON t.id = r.table_id;

CREATE VIEW IF NOT EXISTS user_list AS
  SELECT id, name, email, phone, role, created_at, updated_at FROM users;
`;

export function applySchema(db: DB) {
  db.exec(SQL);
}

export function dropSchema(db: DB) {
  db.exec(`
    DROP VIEW IF EXISTS reservation_list;
    DROP VIEW IF EXISTS user_list;
    DROP TABLE IF EXISTS reservations;
    DROP TABLE IF EXISTS tables;
    DROP TABLE IF EXISTS users;
  `);
}
