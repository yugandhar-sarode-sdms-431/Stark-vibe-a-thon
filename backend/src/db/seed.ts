import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { RESTAURANT, lastSeating, turnTime } from '../config/restaurant.js';
import { freeTables, type Block } from '../services/availability.js';
import { insertReservation } from '../services/reservations.js';
import { addDays, localNow, stamp, toHHMM, weekday, type Now } from '../services/time.js';
import { openDb, type DB } from './connection.js';
import type { Occasion, ReservationStatus, Role, Source, TableRow, Zone } from './schema.js';

const USERS: { name: string; email: string; phone: string; role: Role }[] = [
  { name: 'Yugandhar Sarode', email: 'yugandhar@yopmail.com', phone: '9890011001', role: 'admin' },
  { name: 'Kundansing Gahirwar', email: 'kundansing@yopmail.com', phone: '9890011002', role: 'host' },
  { name: 'Mandar Dhadve', email: 'mandar@yopmail.com', phone: '9890011003', role: 'host' },
  { name: 'Kunal Mane', email: 'kunal@yopmail.com', phone: '9822045671', role: 'customer' },
  { name: 'Shubham Kamble', email: 'shubham@yopmail.com', phone: '9765432108', role: 'customer' },
  { name: 'Ronit Joshi', email: 'ronit@yopmail.com', phone: '8879012345', role: 'customer' },
];

const TABLES: { label: string; zone: Zone; capacity: number; notes?: string }[] = [
  { label: 'T1', zone: 'Window', capacity: 2, notes: 'Corner window, quiet' },
  { label: 'T2', zone: 'Window', capacity: 2 },
  { label: 'T3', zone: 'Window', capacity: 4, notes: 'Street view' },
  { label: 'T4', zone: 'Window', capacity: 4 },
  { label: 'T5', zone: 'Main Hall', capacity: 2 },
  { label: 'T6', zone: 'Main Hall', capacity: 4 },
  { label: 'T7', zone: 'Main Hall', capacity: 4 },
  { label: 'T8', zone: 'Main Hall', capacity: 4, notes: 'Next to the live kitchen' },
  { label: 'T9', zone: 'Main Hall', capacity: 6 },
  { label: 'T10', zone: 'Main Hall', capacity: 6, notes: 'Booth seating' },
  { label: 'T11', zone: 'Patio', capacity: 2 },
  { label: 'T12', zone: 'Patio', capacity: 4, notes: 'Heater available' },
  { label: 'T13', zone: 'Patio', capacity: 4 },
  { label: 'T14', zone: 'Patio', capacity: 6 },
  { label: 'T15', zone: 'Private', capacity: 8, notes: 'Private dining room with AV screen' },
];

const FIRST_NAMES = [
  'Aarav', 'Priya', 'Rohan', 'Sneha', 'Vikram', 'Ananya', 'Karan', 'Neha', 'Aditya', 'Pooja', 'Siddharth', 'Meera', 'Rahul', 'Ishita',
  'Arjun', 'Kavya', 'Nikhil', 'Riya', 'Omkar', 'Tanvi', 'Harsh', 'Divya', 'Yash', 'Shreya', 'Manish', 'Aditi', 'Varun', 'Sanya',
  'Pranav', 'Gauri', 'Tejas', 'Isha', 'Saurabh', 'Mrunal', 'Chetan', 'Rutuja', 'Amit', 'Swati', 'Akash', 'Payal',
];
const LAST_NAMES = [
  'Sharma', 'Kulkarni', 'Deshpande', 'Patil', 'Rao', 'Iyer', 'Mehta', 'Nair', 'Gupta', 'Pillai', 'Verma', 'Banerjee', 'Reddy',
  'Menon', 'Bhosale', 'Chatterjee', 'Jadhav', 'Shinde', 'Agarwal', 'Krishnan', 'Thakur', 'Saxena', 'Pawar', 'Gokhale', 'Kapoor',
  'Malhotra', 'Apte', 'Kale', 'Desai', 'Naik', 'Bapat',
];
const REQUESTS = [
  'Window seat please', 'High chair for a toddler', 'Nut allergy', 'Jain food, no onion or garlic', 'Quiet table, business discussion',
  'Wheelchair access', 'Gluten-free options please', 'Vegan menu', 'Space for a pram', 'Patio if the weather is good', 'Shellfish allergy',
];
const PHONE_PREFIXES = ['98', '97', '99', '90', '88', '87', '70', '77', '81', '93', '94', '95', '96', '62', '73', '74', '75', '78', '79', '80', '82', '84', '86', '89', '91'];
const SLOTS = Array.from({ length: 40 }, (_, i) => RESTAURANT.openMin + i * RESTAURANT.slotMin);

interface Guest {
  name: string;
  phone: string;
  customerId: string | null;
}

interface Visit {
  date: string;
  start: number;
  party: number;
  status: ReservationStatus;
  source: Source;
  seatedAt?: number;
  completedAt?: number;
  guest?: Guest;
  occasion?: Occasion;
  request?: string | null;
  quotedWait?: number;
  table?: string;
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const slotWeight = (min: number) =>
  min >= 1200 && min <= 1290 ? 6 : min >= 1140 ? 3 : min >= 1080 ? 1.6 : min >= 780 && min <= 870 ? 3 : min < 930 ? 1.2 : 0.3;

export const isEmpty = (db: DB) => (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n === 0;

export function seedDatabase(db: DB, now: Now = localNow()) {
  const rand = mulberry32(20261211);
  const pick = <T>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const weighted = <T>(options: [T, number][]) => {
    let r = rand() * options.reduce((sum, [, w]) => sum + w, 0);
    for (const [value, weight] of options) {
      r -= weight;
      if (r < 0) return value;
    }
    return options[options.length - 1][0];
  };
  const pickParty = () => weighted<number>([[1, 2], [2, 38], [3, 10], [4, 27], [5, 6], [6, 10], [7, 2], [8, 5]]);
  const pickSlot = (party: number) => Math.min(weighted(SLOTS.map((s): [number, number] => [s, slotWeight(s)])), lastSeating(party));
  const pickSource = () => weighted<Source>([['online', 50], ['phone', 28], ['walk_in', 22]]);
  const randomGuest = (): Guest => ({
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    phone: `${pick(PHONE_PREFIXES)}${String(between(0, 99_999_999)).padStart(8, '0')}`,
    customerId: null,
  });
  const floor15 = (m: number) => Math.floor(m / 15) * 15;
  const ceil15 = (m: number) => Math.ceil(m / 15) * 15;
  const today = now.date;
  const N = now.min;
  const ts = new Date().toISOString();

  db.transaction(() => {
    const insertUser = db.prepare(
      'INSERT INTO users (id, name, email, phone, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const ids = new Map<string, string>();
    for (const u of USERS) {
      ids.set(u.email, crypto.randomUUID());
      insertUser.run(ids.get(u.email), u.name, u.email, u.phone, bcrypt.hashSync('123456', 10), u.role, ts, ts);
    }
    const staffIds = USERS.filter((u) => u.role !== 'customer').map((u) => ids.get(u.email)!);
    const customers: Guest[] = USERS.filter((u) => u.role === 'customer').map((u) => ({
      name: u.name,
      phone: u.phone,
      customerId: ids.get(u.email)!,
    }));

    const tables: TableRow[] = TABLES.map((t) => ({
      id: crypto.randomUUID(),
      label: t.label,
      zone: t.zone,
      capacity: t.capacity,
      state: 'available',
      notes: t.notes ?? null,
      created_at: ts,
      updated_at: ts,
    }));
    const insertTable = db.prepare(
      'INSERT INTO tables (id, label, zone, capacity, state, notes, created_at, updated_at) VALUES (@id, @label, @zone, @capacity, @state, @notes, @created_at, @updated_at)',
    );
    for (const t of tables) insertTable.run(t);
    const inService = tables.filter((t) => t.label !== 'T13');
    const todayPool = inService.filter((t) => t.label !== 'T5');

    const blocks = new Map<string, Block[]>();
    const add = (v: Visit, pool: TableRow[] = tables): boolean => {
      const duration = turnTime(v.party);
      const dayBlocks = blocks.get(v.date) ?? [];
      blocks.set(v.date, dayBlocks);
      let tableId: string | null = null;
      if (v.status !== 'waiting') {
        const from = v.seatedAt ?? v.start;
        const to = v.completedAt ?? (v.status === 'seated' ? Math.max(from + duration, N) : from + duration);
        const fits = v.table ? tables.filter((t) => t.label === v.table) : freeTables(pool, dayBlocks, { partySize: v.party, start: from, duration: to - from });
        const smallest = fits.filter((t) => t.capacity === fits[0]?.capacity);
        if (!smallest.length) return false;
        tableId = pick(smallest).id;
        if (v.status !== 'cancelled') dayBlocks.push({ reservationId: `seed-${dayBlocks.length}`, tableId, start: from, end: to + RESTAURANT.bufferMin, label: '' });
      }
      const guest = v.guest ?? randomGuest();
      const occasion = v.occasion ?? weighted<Occasion>([['none', 76], ['birthday', 10], ['anniversary', 8], ['business', 6]]);
      const request =
        v.request !== undefined ? v.request : occasion === 'birthday' && rand() < 0.6 ? 'Birthday cake at dessert, please' : rand() < 0.3 ? pick(REQUESTS) : null;
      insertReservation(db, {
        customer_id: guest.customerId,
        guest_name: guest.name,
        guest_phone: guest.phone,
        party_size: v.party,
        date: v.date,
        start_time: toHHMM(v.start),
        duration_min: duration,
        table_id: tableId,
        status: v.status,
        source: v.source,
        occasion,
        special_requests: request,
        quoted_wait_min: v.quotedWait ?? (v.source === 'walk_in' ? pick([10, 15, 20, 25]) : null),
        seated_at: v.seatedAt === undefined ? null : stamp(v.date, v.seatedAt),
        completed_at: v.completedAt === undefined ? null : stamp(v.date, v.completedAt),
        created_by: v.source === 'online' ? guest.customerId : pick(staffIds),
      });
      return true;
    };
    const addAtFirstFree = (v: Omit<Visit, 'start'>, starts: number[], pool?: TableRow[]) => starts.some((start) => add({ ...v, start }, pool));

    for (let d = 30; d >= 1; d--) {
      const date = addDays(today, -d);
      const dow = weekday(date);
      const count = dow === 0 || dow === 5 || dow === 6 ? between(30, 38) : between(18, 25);
      for (let i = 0; i < count; i++) {
        const party = pickParty();
        const start = pickSlot(party);
        const source = pickSource();
        const roll = rand();
        const status: ReservationStatus = roll < 0.08 && source !== 'walk_in' ? 'no_show' : roll < 0.14 ? 'cancelled' : 'completed';
        const seatedAt = status === 'completed' ? start + between(0, source === 'walk_in' ? 20 : 8) : undefined;
        const completedAt = seatedAt === undefined ? undefined : seatedAt + turnTime(party) + between(-20, 5);
        add({ date, start, party, status, source, seatedAt, completedAt });
      }
    }

    const pastVisits: [number, number, number, ReservationStatus, Occasion][] = [
      [0, 26, 2, 'completed', 'anniversary'],
      [0, 12, 4, 'completed', 'none'],
      [0, 5, 2, 'cancelled', 'none'],
      [1, 21, 3, 'completed', 'birthday'],
      [1, 8, 2, 'completed', 'none'],
      [2, 17, 6, 'completed', 'business'],
      [2, 3, 2, 'no_show', 'none'],
    ];
    for (const [c, daysAgo, party, status, occasion] of pastVisits) {
      addAtFirstFree(
        { date: addDays(today, -daysAgo), party, status, source: 'online', guest: customers[c], occasion },
        [1200, 1215, 1170, 1245, 810, 840],
      );
    }

    if (N >= 90) {
      add({ date: today, start: floor15(N - 85), party: 2, status: 'completed', source: 'online', seatedAt: N - 83, completedAt: N - 3, table: 'T5' });
    }

    const seatedNow: { party: number; ago: number; source: Source; guest?: Guest; occasion?: Occasion; request?: string | null }[] = [
      { party: 2, ago: 66, source: 'online' },
      {
        party: 4,
        ago: 42,
        source: 'phone',
        guest: { name: 'Rakesh Sharma', phone: '9823011456', customerId: null },
        occasion: 'birthday',
        request: 'Birthday cake at dessert, please',
      },
      { party: 2, ago: 31, source: 'walk_in', occasion: 'none' },
      { party: 6, ago: 20, source: 'online', occasion: 'business', request: 'Quiet table, business discussion' },
      { party: 3, ago: 8, source: 'walk_in', occasion: 'none' },
    ];
    for (const s of seatedNow) {
      const seatedAt = N - s.ago;
      if (seatedAt < 0) continue;
      const start = s.source === 'walk_in' ? Math.max(0, seatedAt - between(5, 15)) : Math.round(seatedAt / 15) * 15;
      add({ date: today, start, party: s.party, status: 'seated', source: s.source, seatedAt, guest: s.guest, occasion: s.occasion, request: s.request }, todayPool);
    }

    if (N >= 20) {
      add(
        {
          date: today,
          start: floor15(N - 20),
          party: 3,
          status: 'booked',
          source: 'phone',
          guest: { name: 'Rohit Kulkarni', phone: '9850123478', customerId: null },
          occasion: 'none',
          request: null,
        },
        todayPool,
      );
    }

    const upcoming: { offset: number; party: number; guest?: Guest; occasion?: Occasion; request?: string | null }[] = [
      { offset: 10, party: 2, guest: { name: 'Ananya Rao', phone: '9970334412', customerId: null } },
      { offset: 22, party: 4 },
      { offset: 50, party: 2 },
      { offset: 70, party: 6 },
      { offset: 95, party: 2, guest: customers[0], occasion: 'anniversary', request: 'Window seat please' },
      { offset: 120, party: 4 },
      { offset: 150, party: 8, occasion: 'business', request: 'Set menu for a team dinner' },
      { offset: 165, party: 2 },
      { offset: 180, party: 4 },
      { offset: 200, party: 5 },
      { offset: 225, party: 2 },
      { offset: 240, party: 4 },
      { offset: 255, party: 3 },
      { offset: 270, party: 2 },
    ];
    for (const u of upcoming) {
      const start = ceil15(N + u.offset);
      if (start < RESTAURANT.openMin || start > lastSeating(u.party)) continue;
      add({ date: today, start, party: u.party, status: 'booked', source: u.guest?.customerId ? 'online' : pick<Source>(['online', 'phone']), guest: u.guest, occasion: u.occasion, request: u.request }, todayPool);
    }
    for (let i = 0; i < 10; i++) {
      const party = pickParty();
      const start = pickSlot(party);
      if (start > N + 30) add({ date: today, start, party, status: 'booked', source: pick<Source>(['online', 'phone']) }, todayPool);
    }

    for (let i = 0; i < 14; i++) {
      const party = pickParty();
      const duration = turnTime(party);
      const latestStart = N - duration - 25;
      if (latestStart < RESTAURANT.openMin) break;
      const start = floor15(between(Math.max(RESTAURANT.openMin, N - 300), latestStart));
      const source = pickSource();
      if (source !== 'walk_in' && rand() < 0.08) {
        add({ date: today, start, party, status: 'no_show', source }, todayPool);
        continue;
      }
      const seatedAt = start + between(0, 10);
      add({ date: today, start, party, status: 'completed', source, seatedAt, completedAt: Math.min(seatedAt + duration + between(-15, 5), N - 5) }, todayPool);
    }

    const waiting: { party: number; waited: number; quote: number; guest: Guest }[] = [
      { party: 2, waited: 18, quote: 20, guest: { name: 'Meera Pillai', phone: '9881204567', customerId: null } },
      { party: 4, waited: 11, quote: 25, guest: { name: 'Arjun Deshpande', phone: '9922318845', customerId: null } },
      { party: 3, waited: 4, quote: 15, guest: { name: 'Sanya Kapoor', phone: '7798012234', customerId: null } },
    ];
    for (const w of waiting) {
      if (N - w.waited < 0) continue;
      add({ date: today, start: N - w.waited, party: w.party, status: 'waiting', source: 'walk_in', quotedWait: w.quote, guest: w.guest, occasion: 'none', request: null });
    }

    for (let d = 1; d <= 7; d++) {
      const date = addDays(today, d);
      const dow = weekday(date);
      const count = dow === 0 || dow === 5 || dow === 6 ? between(18, 24) : between(9, 14);
      for (let i = 0; i < count; i++) {
        const party = pickParty();
        add({ date, start: pickSlot(party), party, status: 'booked', source: weighted<Source>([['online', 62], ['phone', 38]]) }, inService);
      }
    }

    const futureVisits: [number, number, number, Occasion, string][] = [
      [0, 3, 4, 'birthday', 'High chair for a toddler'],
      [1, 2, 2, 'none', 'Window seat please'],
      [2, 5, 6, 'business', 'Quiet table for a client dinner'],
    ];
    for (const [c, days, party, occasion, request] of futureVisits) {
      addAtFirstFree(
        { date: addDays(today, days), party, status: 'booked', source: 'online', guest: customers[c], occasion, request },
        [1230, 1215, 1245, 1200, 1185, 1170],
        inService,
      );
    }
    addAtFirstFree(
      { date: addDays(today, 4), party: 8, status: 'booked', source: 'phone', occasion: 'business', request: 'Corporate dinner, set menu' },
      [1200, 1230, 1170],
      inService,
    );

    db.prepare(`UPDATE tables SET state = 'cleaning' WHERE label = 'T5'`).run();
    db.prepare(`UPDATE tables SET state = 'out_of_service', notes = 'Wobbly base. Repair booked' WHERE label = 'T13'`).run();
  })();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = openDb(env.dbPath);
  if (isEmpty(db)) {
    seedDatabase(db);
    console.log('Seeded demo data for Saffron & Sage.');
  } else {
    console.log('Database already has data. Run "npm run reset" to start fresh.');
  }
  db.close();
}
