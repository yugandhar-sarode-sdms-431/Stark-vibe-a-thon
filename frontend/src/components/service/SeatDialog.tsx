import { Armchair, Sparkles, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { errorMessage } from '@/api/client'
import { reservationsApi, serviceApi } from '@/api/resources'
import type { Reservation, SeatOptions } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMinutes } from '@/lib/format'
import { act, cn } from '@/lib/utils'

interface SeatDialogProps {
  reservation: Reservation | null
  onClose: () => void
  onSeated: () => void
}

const optionClass = (selected: boolean) =>
  cn(
    'rounded-lg border bg-card text-left transition-colors outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50',
    selected && 'border-primary bg-accent',
  )

export function SeatDialog({ reservation, onClose, onSeated }: SeatDialogProps) {
  const [options, setOptions] = useState<SeatOptions | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [choice, setChoice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const last = useRef(reservation)
  if (reservation) last.current = reservation
  const party = reservation ?? last.current

  useEffect(() => {
    if (!reservation) return
    let active = true
    setOptions(null)
    setError(null)
    setChoice(null)
    serviceApi
      .seatOptions(reservation.id)
      .then((data) => {
        if (!active) return
        setOptions(data)
        setChoice(data.suggestions[0]?.id ?? null)
      })
      .catch((err) => active && setError(errorMessage(err)))
    return () => {
      active = false
    }
  }, [reservation])

  const all = options ? [...options.suggestions, ...options.others] : []
  const chosen = all.find((o) => o.id === choice)

  const seat = async () => {
    if (!reservation || !chosen) return
    setSaving(true)
    const result = await act(reservationsApi.setStatus(reservation.id, 'seated', chosen.id), `${reservation.guest_name} seated at ${chosen.label}`)
    setSaving(false)
    if (result) {
      onClose()
      onSeated()
    }
  }

  return (
    <Dialog open={reservation !== null} onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Seat {party?.guest_name}</DialogTitle>
          <DialogDescription>
            Party of {party?.party_size}
            {options && ` · needs a table for about ${formatMinutes(options.durationMin)}`}. Only free tables that fit are shown.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <EmptyState icon={TriangleAlert} title="Couldn't load free tables" message={error} />
        ) : !options ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading free tables">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : all.length === 0 ? (
          <EmptyState
            icon={Armchair}
            title="No table fits right now"
            message="Every free table is too small or held for an upcoming booking. Keep the party on the waitlist."
          />
        ) : (
          <div className="max-h-96 space-y-4 overflow-y-auto pr-1">
            <section className="space-y-2" aria-labelledby="smart-suggestions">
              <h3 id="smart-suggestions" className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                Smart suggestions (rule-based)
              </h3>
              <div role="radiogroup" aria-labelledby="smart-suggestions" className="grid gap-2">
                {options.suggestions.map((o, index) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={choice === o.id}
                    onClick={() => setChoice(o.id)}
                    className={cn(optionClass(choice === o.id), 'flex items-start justify-between gap-3 p-3')}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">
                        {o.label} <span className="font-normal text-muted-foreground">· {o.capacity} seats</span>
                      </span>
                      <span className="block text-xs text-muted-foreground">{o.reason}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      {index === 0 && <Badge>Best match</Badge>}
                      {o.assigned && <Badge variant="secondary">Booked table</Badge>}
                    </span>
                  </button>
                ))}
              </div>
            </section>
            {options.others.length > 0 && (
              <section className="space-y-2" aria-labelledby="other-tables">
                <h3 id="other-tables" className="text-xs font-semibold text-muted-foreground">
                  Other free tables
                </h3>
                <div role="radiogroup" aria-labelledby="other-tables" className="flex flex-wrap gap-2">
                  {options.others.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={choice === o.id}
                      aria-label={`${o.label}, ${o.reason}`}
                      title={o.reason}
                      onClick={() => setChoice(o.id)}
                      className={cn(optionClass(choice === o.id), 'px-3 py-1.5 text-sm font-medium')}
                    >
                      {o.label} · {o.capacity}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button onClick={seat} disabled={!chosen} loading={saving}>
            {chosen ? `Seat at ${chosen.label}` : 'Seat party'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
