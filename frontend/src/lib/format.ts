import { Briefcase, Cake, Footprints, Globe, Heart, Phone, type LucideIcon } from 'lucide-react'
import type { Occasion, Reservation, Role, Source } from '@/api/types'

const pad = (n: number) => String(n).padStart(2, '0')

export const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayStr = () => toDateStr(new Date())
export const nowMinutes = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}
export const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

export function parseDate(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(value: string, days: number) {
  const d = parseDate(value)
  d.setDate(d.getDate() + days)
  return toDateStr(d)
}

const shortDate = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const longDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

export const formatDate = (value: string) => shortDate.format(parseDate(value))
export const formatDateLong = (value: string) => longDate.format(parseDate(value))

export function relativeDay(value: string) {
  const today = todayStr()
  if (value === today) return 'Today'
  if (value === addDays(today, 1)) return 'Tomorrow'
  if (value === addDays(today, -1)) return 'Yesterday'
  return formatDate(value)
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${pad(m)}m` : `${h}h`
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const surname = (name: string) => name.trim().split(/\s+/).pop() ?? name
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
export const formatPhone = (phone: string) => (phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone)
export const hasStarted = (r: Pick<Reservation, 'date' | 'start_time'>) => {
  const today = todayStr()
  return r.date < today || (r.date === today && toMin(r.start_time) <= nowMinutes())
}

export const PHONE_PATTERN = /^[6-9]\d{9}$/
export const PHONE_HINT = 'Enter a valid 10-digit Indian mobile number'

export const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', host: 'Host', customer: 'Customer' }

export const SOURCE_META: Record<Source, { label: string; icon: LucideIcon }> = {
  online: { label: 'Online', icon: Globe },
  phone: { label: 'Phone', icon: Phone },
  walk_in: { label: 'Walk-in', icon: Footprints },
}

export const OCCASION_META: Record<Occasion, { label: string; icon: LucideIcon | null }> = {
  none: { label: 'No occasion', icon: null },
  birthday: { label: 'Birthday', icon: Cake },
  anniversary: { label: 'Anniversary', icon: Heart },
  business: { label: 'Business', icon: Briefcase },
}
