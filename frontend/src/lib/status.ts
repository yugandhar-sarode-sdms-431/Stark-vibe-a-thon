import {
  AlarmClock,
  Ban,
  CalendarClock,
  CheckCheck,
  CircleCheck,
  Hourglass,
  SprayCan,
  UserX,
  Utensils,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export type StatusKey =
  | 'available'
  | 'reserved_soon'
  | 'booked'
  | 'occupied'
  | 'seated'
  | 'waiting'
  | 'late'
  | 'no_show'
  | 'completed'
  | 'cancelled'
  | 'cleaning'
  | 'out_of_service'

type Tone = 'emerald' | 'sky' | 'violet' | 'amber' | 'rose' | 'stone'

const TONES: Record<Tone, { badge: string; tile: string; iconClass: string; dot: string }> = {
  emerald: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    tile: 'border-emerald-200 bg-emerald-50/60 hover:border-emerald-400',
    iconClass: 'text-emerald-600',
    dot: 'bg-emerald-500',
  },
  sky: {
    badge: 'border-sky-200 bg-sky-50 text-sky-800',
    tile: 'border-sky-200 bg-sky-50/80 hover:border-sky-400',
    iconClass: 'text-sky-600',
    dot: 'bg-sky-500',
  },
  violet: {
    badge: 'border-violet-200 bg-violet-50 text-violet-800',
    tile: 'border-violet-200 bg-violet-50/80 hover:border-violet-400',
    iconClass: 'text-violet-600',
    dot: 'bg-violet-500',
  },
  amber: {
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    tile: 'border-amber-300 bg-amber-50/80 hover:border-amber-400',
    iconClass: 'text-amber-600',
    dot: 'bg-amber-500',
  },
  rose: {
    badge: 'border-rose-200 bg-rose-50 text-rose-800',
    tile: 'border-rose-200 bg-rose-50/80 hover:border-rose-400',
    iconClass: 'text-rose-600',
    dot: 'bg-rose-500',
  },
  stone: {
    badge: 'border-stone-200 bg-stone-100 text-stone-700',
    tile: 'border-stone-200 bg-stone-100/80 hover:border-stone-400',
    iconClass: 'text-stone-500',
    dot: 'bg-stone-400',
  },
}

const STATUS: Record<StatusKey, { label: string; tone: Tone; icon: LucideIcon }> = {
  available: { label: 'Available', tone: 'emerald', icon: CircleCheck },
  reserved_soon: { label: 'Reserved soon', tone: 'sky', icon: CalendarClock },
  booked: { label: 'Booked', tone: 'sky', icon: CalendarClock },
  occupied: { label: 'Occupied', tone: 'violet', icon: Utensils },
  seated: { label: 'Seated', tone: 'violet', icon: Utensils },
  waiting: { label: 'Waiting', tone: 'amber', icon: Hourglass },
  late: { label: 'Late', tone: 'amber', icon: AlarmClock },
  no_show: { label: 'No-show', tone: 'rose', icon: UserX },
  completed: { label: 'Completed', tone: 'stone', icon: CheckCheck },
  cancelled: { label: 'Cancelled', tone: 'stone', icon: Ban },
  cleaning: { label: 'Cleaning', tone: 'stone', icon: SprayCan },
  out_of_service: { label: 'Out of service', tone: 'stone', icon: Wrench },
}

export function statusMeta(key: StatusKey) {
  const status = STATUS[key]
  return { ...status, ...TONES[status.tone] }
}

export const FLOOR_STATUSES: StatusKey[] = ['available', 'reserved_soon', 'occupied', 'cleaning', 'out_of_service']

export const statusOptions = (keys: StatusKey[]) => keys.map((key) => ({ value: key, label: STATUS[key].label }))
