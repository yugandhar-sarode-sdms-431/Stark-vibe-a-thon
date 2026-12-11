import { Users } from 'lucide-react'
import type { FloorTable, Zone } from '@/api/types'
import { StatusBadge } from '@/components/StatusBadge'
import { formatMinutes, surname } from '@/lib/format'
import { statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'

const ZONES: Zone[] = ['Window', 'Main Hall', 'Patio', 'Private']

const tileSize = (capacity: number) =>
  capacity <= 2 ? 'min-h-28' : capacity <= 4 ? 'min-h-32' : capacity <= 6 ? 'col-span-2 min-h-32' : 'col-span-2 min-h-36'

function freesText(table: FloorTable) {
  if (!table.current || table.freesInMin === null) return null
  const over = table.current.minutes_seated - table.current.duration_min
  return over > 0 ? { text: `Overdue ~${over} min`, overdue: true } : { text: `Frees in ~${table.freesInMin} min`, overdue: false }
}

export function tileInfo(table: FloorTable) {
  if (table.current) {
    return `${surname(table.current.guest_name)} · ${table.current.party_size} · seated ${formatMinutes(table.current.minutes_seated)}`
  }
  if (table.status === 'out_of_service') return table.notes || 'Out of service'
  const next = table.next
  if (!next) return table.status === 'cleaning' ? 'Mark ready once reset' : 'Free for the rest of today'
  return `${next.late ? 'Late' : 'Next'} ${next.start_time} · ${surname(next.guest_name)} (${next.party_size})`
}

function SeatDots({ capacity, filled, dotClass }: { capacity: number; filled: number; dotClass: string }) {
  return (
    <span className="flex flex-wrap gap-1" aria-hidden="true">
      {Array.from({ length: capacity }, (_, i) => (
        <span key={i} className={cn('size-2 rounded-full', i < filled ? dotClass : 'bg-foreground/15')} />
      ))}
    </span>
  )
}

function TableTile({ table, onSelect }: { table: FloorTable; onSelect: (table: FloorTable) => void }) {
  const meta = statusMeta(table.status)
  const info = tileInfo(table)
  const frees = freesText(table)
  return (
    <button
      type="button"
      onClick={() => onSelect(table)}
      aria-label={`${table.label}, ${table.capacity} seats, ${meta.label}. ${info}${frees ? `. ${frees.text}` : ''}`}
      className={cn(
        'flex flex-col justify-between gap-2 rounded-lg border p-3 text-left shadow-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        meta.tile,
        tileSize(table.capacity),
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span>
          <span className="block text-base leading-none font-semibold">{table.label}</span>
          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="size-3" aria-hidden="true" />
            {table.capacity}
          </span>
        </span>
        <StatusBadge status={table.status} className="bg-card/80" />
      </span>
      <SeatDots capacity={table.capacity} filled={table.current?.party_size ?? 0} dotClass={meta.dot} />
      <span className="truncate text-xs font-medium text-foreground/80">{info}</span>
      {frees && (
        <span className={cn('-mt-1.5 text-xs font-medium', frees.overdue ? statusMeta('late').iconClass : 'text-muted-foreground')}>{frees.text}</span>
      )}
    </button>
  )
}

export function FloorView({ tables, onSelect }: { tables: FloorTable[]; onSelect: (table: FloorTable) => void }) {
  return (
    <div className="space-y-5">
      {ZONES.map((zone) => {
        const inZone = tables.filter((t) => t.zone === zone)
        if (!inZone.length) return null
        const free = inZone.filter((t) => t.status === 'available').length
        return (
          <section key={zone} aria-labelledby={`zone-${zone}`} className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <h2 id={`zone-${zone}`} className="text-base font-semibold">
                {zone}
              </h2>
              <p className="text-xs text-muted-foreground">
                {free} of {inZone.length} free
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-6">
              {inZone.map((table) => (
                <TableTile key={table.id} table={table} onSelect={onSelect} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
