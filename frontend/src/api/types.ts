export type Role = 'admin' | 'host' | 'customer'
export type ReservationStatus = 'waiting' | 'booked' | 'seated' | 'completed' | 'cancelled' | 'no_show'
export type Source = 'online' | 'phone' | 'walk_in'
export type Occasion = 'none' | 'birthday' | 'anniversary' | 'business'
export type Zone = 'Window' | 'Main Hall' | 'Patio' | 'Private'
export type TableState = 'available' | 'cleaning' | 'out_of_service'
export type FloorStatus = 'available' | 'reserved_soon' | 'occupied' | 'cleaning' | 'out_of_service'

export interface User {
  id: string
  name: string
  email: string
  phone: string | null
  role: Role
  created_at?: string
}

export interface Reservation {
  id: string
  ref_code: string
  customer_id: string | null
  guest_name: string
  guest_phone: string
  party_size: number
  date: string
  start_time: string
  duration_min: number
  table_id: string | null
  table_label: string | null
  table_zone: Zone | null
  status: ReservationStatus
  source: Source
  occasion: Occasion
  special_requests: string | null
  quoted_wait_min: number | null
  seated_at: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
  late?: boolean
  minutes_until?: number
  waited_min?: number
}

export interface DiningTable {
  id: string
  label: string
  zone: Zone
  capacity: number
  state: TableState
  notes: string | null
  created_at: string
  updated_at: string
}

export interface FloorTable extends DiningTable {
  status: FloorStatus
  current: (Reservation & { minutes_seated: number }) | null
  freesInMin: number | null
  next: Reservation | null
  bookings: Reservation[]
}

export interface Floor {
  now: { date: string; time: string }
  tables: FloorTable[]
  upcoming: Reservation[]
  waitlist: Reservation[]
}

export interface Slot {
  time: string
  available: boolean
  reason: string | null
}

export interface SeatOption {
  id: string
  label: string
  zone: Zone
  capacity: number
  free_until: string | null
  free_min: number
  assigned: boolean
  reason: string
}

export interface SeatOptions {
  partySize: number
  durationMin: number
  suggestions: SeatOption[]
  others: SeatOption[]
}

export interface WaitEstimate {
  minutes: number | null
  tableLabel: string | null
  reason: string
}

export interface Dashboard {
  now: { date: string; time: string }
  covers: { served: number; expected: number }
  occupancy: { pct: number; guests: number; seats: number; tablesOccupied: number; tablesTotal: number }
  waitlist: { count: number; longestWaitMin: number }
  noShow: { pct: number; noShows: number; total: number }
  coversByHour: { hour: string; served: number; booked: number }[]
  arrivals: Reservation[]
}

export interface Paged<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}

export interface ApiErrorBody {
  error: string
  details: unknown
}

export interface BookingInput {
  partySize: number
  date: string
  time: string
  guestName: string
  guestPhone: string
  occasion: Occasion
  specialRequests: string
}

export interface WalkInInput {
  partySize: number
  guestName: string
  guestPhone: string
  quotedWaitMin?: number | null
}

export type StatusChange = 'seated' | 'completed' | 'cancelled' | 'no_show'
