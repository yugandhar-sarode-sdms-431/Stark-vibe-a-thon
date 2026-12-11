import { Users } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Reservation } from '@/api/types'
import { OCCASION_META, SOURCE_META, formatPhone } from '@/lib/format'

export function ReservationLine({ r, lead, badge, actions }: { r: Reservation; lead?: ReactNode; badge?: ReactNode; actions?: ReactNode }) {
  const source = SOURCE_META[r.source]
  const occasion = OCCASION_META[r.occasion]
  return (
    <li className="rounded-lg border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="flex items-baseline gap-2 text-sm font-semibold">
            {lead && <span className="shrink-0">{lead}</span>}
            <span className="truncate">{r.guest_name}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Users className="size-3" aria-hidden="true" />
              {r.party_size}
            </span>
            {r.table_label && <span>{r.table_label}</span>}
            <span className="inline-flex items-center gap-1">
              <source.icon className="size-3" aria-hidden="true" />
              {source.label}
            </span>
            <span>{formatPhone(r.guest_phone)}</span>
            {occasion.icon && (
              <span className="inline-flex items-center gap-1 text-foreground/80">
                <occasion.icon className="size-3" aria-hidden="true" />
                {occasion.label}
              </span>
            )}
          </p>
          {r.special_requests && <p className="text-xs text-foreground/80">Note: {r.special_requests}</p>}
        </div>
        {badge}
      </div>
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </li>
  )
}
