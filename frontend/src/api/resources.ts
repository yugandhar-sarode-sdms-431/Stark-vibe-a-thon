import { api } from './client'
import type {
  BookingInput,
  Dashboard,
  DiningTable,
  Floor,
  Paged,
  Reservation,
  SeatOptions,
  Slot,
  StatusChange,
  TableState,
  User,
  WaitEstimate,
  WalkInInput,
} from './types'

type Session = { token: string; user: User }

export const authApi = {
  login: (email: string, password: string) => api.post<Session>('/auth/login', { email, password }).then((r) => r.data),
  register: (body: { name: string; email: string; password: string; phone: string }) =>
    api.post<Session>('/auth/register', body).then((r) => r.data),
  me: () => api.get<{ user: User }>('/auth/me').then((r) => r.data.user),
}

export const reservationsApi = {
  availability: (date: string, partySize: number) =>
    api.get<Slot[]>('/availability', { params: { date, partySize } }).then((r) => r.data),
  book: (body: BookingInput) => api.post<Reservation>('/reservations', body).then((r) => r.data),
  addWalkIn: (body: WalkInInput) => api.post<Reservation>('/reservations', { ...body, source: 'walk_in' }).then((r) => r.data),
  mine: () => api.get<Paged<Reservation>>('/reservations', { params: { pageSize: 100, sort: 'date:desc' } }).then((r) => r.data.data),
  setStatus: (id: string, status: StatusChange, tableId?: string) =>
    api.patch<Reservation>(`/reservations/${id}/status`, { status, tableId }).then((r) => r.data),
}

export const serviceApi = {
  floor: () => api.get<Floor>('/service/floor').then((r) => r.data),
  seatOptions: (reservationId: string) => api.get<SeatOptions>('/service/suggest', { params: { reservationId } }).then((r) => r.data),
  waitEstimate: (partySize: number) => api.get<WaitEstimate>('/service/wait-estimate', { params: { partySize } }).then((r) => r.data),
  dashboard: () => api.get<Dashboard>('/dashboard').then((r) => r.data),
  setTableState: (id: string, state: TableState) => api.patch<DiningTable>(`/tables/${id}/state`, { state }).then((r) => r.data),
}

export const crudApi = {
  list: <T>(endpoint: string, params: Record<string, string | number>) => api.get<Paged<T>>(endpoint, { params }).then((r) => r.data),
  create: (endpoint: string, body: Record<string, unknown>) => api.post(endpoint, body).then((r) => r.data),
  update: (endpoint: string, id: string, body: Record<string, unknown>) => api.patch(`${endpoint}/${id}`, body).then((r) => r.data),
  remove: (endpoint: string, id: string) => api.delete(`${endpoint}/${id}`).then(() => true),
}
