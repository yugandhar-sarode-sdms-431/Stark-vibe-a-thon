import { Armchair, CalendarCheck, CalendarPlus, ChartColumn, ClipboardList, LayoutGrid, Users, type LucideIcon } from 'lucide-react'
import type { Role } from '@/api/types'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  roles: Role[]
}

export const NAV: NavItem[] = [
  { path: '/service', label: 'Service', icon: LayoutGrid, roles: ['admin', 'host'] },
  { path: '/book', label: 'Book a table', icon: CalendarPlus, roles: ['admin', 'host', 'customer'] },
  { path: '/my-reservations', label: 'My reservations', icon: CalendarCheck, roles: ['customer'] },
  { path: '/reservations', label: 'Reservations', icon: ClipboardList, roles: ['admin', 'host'] },
  { path: '/dashboard', label: 'Dashboard', icon: ChartColumn, roles: ['admin', 'host'] },
  { path: '/tables', label: 'Tables', icon: Armchair, roles: ['admin'] },
  { path: '/users', label: 'Users', icon: Users, roles: ['admin'] },
]
