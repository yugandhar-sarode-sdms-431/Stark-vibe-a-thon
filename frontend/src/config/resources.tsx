import { Armchair, Ban, CheckCheck, ClipboardList, Users, UserX } from 'lucide-react'
import { reservationsApi } from '@/api/resources'
import type { DiningTable, Reservation, Role, User } from '@/api/types'
import type { ResourceConfig } from '@/components/crud/ResourcePage'
import { StatusBadge } from '@/components/StatusBadge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { OCCASION_META, ROLE_LABEL, SOURCE_META, formatDate, formatPhone, hasStarted, initials } from '@/lib/format'
import { statusOptions } from '@/lib/status'

const ZONE_OPTIONS = ['Window', 'Main Hall', 'Patio', 'Private'].map((zone) => ({ value: zone, label: zone }))
const ROLE_OPTIONS = (Object.keys(ROLE_LABEL) as Role[]).map((role) => ({ value: role, label: ROLE_LABEL[role] }))
const SOURCE_OPTIONS = Object.entries(SOURCE_META).map(([value, meta]) => ({ value, label: meta.label }))

export const tablesConfig: ResourceConfig<DiningTable> = {
  title: 'Tables',
  description: 'Set up the floor. Live occupancy is shown on the Service screen.',
  endpoint: '/tables',
  singular: 'table',
  titleField: 'label',
  defaultSort: 'label:asc',
  searchPlaceholder: 'Search label or notes',
  emptyIcon: Armchair,
  canCreate: true,
  canEdit: true,
  canDelete: true,
  pageSize: 20,
  fields: [
    { name: 'label', label: 'Label', type: 'text', required: true, maxLength: 12, placeholder: 'T16', sortable: true },
    { name: 'zone', label: 'Zone', type: 'select', options: ZONE_OPTIONS, required: true, filterable: true, sortable: true },
    { name: 'capacity', label: 'Seats', type: 'number', required: true, min: 2, max: 12, sortable: true },
    {
      name: 'state',
      label: 'State',
      type: 'select',
      options: statusOptions(['available', 'cleaning', 'out_of_service']),
      required: true,
      defaultValue: 'available',
      filterable: true,
      sortable: true,
      render: (t) => <StatusBadge status={t.state} />,
    },
    { name: 'notes', label: 'Notes', type: 'text', maxLength: 200, placeholder: 'Heater available', hideOnMobile: true },
  ],
}

export const usersConfig: ResourceConfig<User> = {
  title: 'Users',
  description: 'Staff and guest accounts. Change a role to grant or remove access.',
  endpoint: '/users',
  singular: 'user',
  titleField: 'name',
  defaultSort: 'name:asc',
  searchPlaceholder: 'Search name, email or phone',
  emptyIcon: Users,
  canEdit: true,
  editLabel: 'Change role',
  fields: [
    {
      name: 'name',
      label: 'Name',
      type: 'text',
      inForm: false,
      sortable: true,
      render: (u) => (
        <span className="flex items-center gap-2">
          <Avatar size="sm">
            <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">{initials(u.name)}</AvatarFallback>
          </Avatar>
          <span className="truncate font-medium">{u.name}</span>
        </span>
      ),
    },
    { name: 'email', label: 'Email', type: 'text', inForm: false, sortable: true },
    { name: 'phone', label: 'Phone', type: 'text', inForm: false, hideOnMobile: true, render: (u) => (u.phone ? formatPhone(u.phone) : '-') },
    {
      name: 'role',
      label: 'Role',
      type: 'select',
      options: ROLE_OPTIONS,
      required: true,
      filterable: true,
      sortable: true,
      render: (u) => <Badge variant={u.role === 'customer' ? 'outline' : 'secondary'}>{ROLE_LABEL[u.role]}</Badge>,
    },
    { name: 'created_at', label: 'Joined', type: 'date', inForm: false, sortable: true, hideOnMobile: true },
  ],
}

export const reservationsConfig: ResourceConfig<Reservation> = {
  title: 'Reservations',
  description: 'Every online, phone and walk-in visit. Search, filter and close out bookings.',
  endpoint: '/reservations',
  singular: 'reservation',
  titleField: 'guest_name',
  defaultSort: 'date:desc',
  searchPlaceholder: 'Search name, phone or DS- code',
  emptyIcon: ClipboardList,
  readOnly: true,
  fields: [
    {
      name: 'guest_name',
      label: 'Guest',
      type: 'text',
      sortable: true,
      render: (r) => (
        <span className="block min-w-0">
          <span className="block truncate font-medium">{r.guest_name}</span>
          <span className="block text-xs font-normal text-muted-foreground">
            {r.ref_code} · {formatPhone(r.guest_phone)}
          </span>
        </span>
      ),
    },
    {
      name: 'date',
      label: 'When',
      type: 'date',
      sortable: true,
      filterable: true,
      render: (r) => (
        <span className="whitespace-nowrap">
          {formatDate(r.date)} · {r.start_time}
        </span>
      ),
    },
    { name: 'party_size', label: 'Guests', type: 'number', sortable: true },
    { name: 'table_label', label: 'Table', type: 'text' },
    {
      name: 'source',
      label: 'Source',
      type: 'select',
      options: SOURCE_OPTIONS,
      filterable: true,
      hideOnMobile: true,
      render: (r) => {
        const { icon: Icon, label } = SOURCE_META[r.source]
        return (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Icon className="size-3.5" aria-hidden="true" />
            {label}
          </span>
        )
      },
    },
    {
      name: 'occasion',
      label: 'Occasion',
      type: 'text',
      hideOnMobile: true,
      render: (r) => (r.occasion === 'none' ? <span className="text-muted-foreground">-</span> : OCCASION_META[r.occasion].label),
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      options: statusOptions(['booked', 'waiting', 'seated', 'completed', 'cancelled', 'no_show']),
      filterable: true,
      sortable: true,
      render: (r) => <StatusBadge status={r.status} />,
    },
  ],
  rowActions: [
    {
      label: 'Mark completed',
      icon: CheckCheck,
      show: (r) => r.status === 'seated',
      run: (r) => reservationsApi.setStatus(r.id, 'completed'),
      success: (r) => `${r.guest_name} completed. ${r.table_label ?? 'The table'} is being cleaned`,
    },
    {
      label: 'Mark no-show',
      icon: UserX,
      destructive: true,
      show: (r) => r.status === 'booked' && hasStarted(r),
      run: (r) => reservationsApi.setStatus(r.id, 'no_show'),
      success: (r) => `${r.guest_name} marked as no-show`,
      confirm: {
        title: (r) => `Mark ${r.guest_name} as no-show?`,
        description: (r) => `The ${r.start_time} booking for ${r.party_size} is closed and its table is released.`,
        label: 'Mark no-show',
      },
    },
    {
      label: 'Cancel reservation',
      icon: Ban,
      destructive: true,
      show: (r) => r.status === 'booked' || r.status === 'waiting',
      run: (r) => reservationsApi.setStatus(r.id, 'cancelled'),
      success: (r) => `${r.guest_name}'s reservation cancelled`,
      confirm: {
        title: (r) => `Cancel ${r.guest_name}'s reservation?`,
        description: (r) => `${formatDate(r.date)} at ${r.start_time} for ${r.party_size}. The table becomes free for other guests.`,
        label: 'Cancel reservation',
      },
    },
  ],
}
