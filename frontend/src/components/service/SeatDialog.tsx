import { Armchair, TriangleAlert } from 'lucide-react'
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
        setChoice(data.options[0]?.id ?? null)
      })
      .catch((err) => active && setError(errorMessage(err)))
    return () => {
      active = false
    }
  }, [reservation])

  const chosen = options?.options.find((o) => o.id === choice)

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
            {options && ` · needs a table for about ${formatMinutes(options.durationMin)}`}. Showing free tables that fit.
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
        ) : options.options.length === 0 ? (
          <EmptyState
            icon={Armchair}
            title="No table fits right now"
            message="Every free table is too small or held for an upcoming booking. Keep the party on the waitlist."
          />
        ) : (
          <div role="radiogroup" aria-label="Free tables" className="grid max-h-80 gap-2 overflow-y-auto pr-1">
            {options.options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={choice === o.id}
                onClick={() => setChoice(o.id)}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-lg border bg-card p-3 text-left transition-colors outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50',
                  choice === o.id && 'border-primary bg-accent',
                )}
              >
                <span>
                  <span className="block text-sm font-semibold">
                    {o.label} <span className="font-normal text-muted-foreground">· {o.zone}</span>
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {o.capacity} seats · {o.free_until ? `free until ${o.free_until}` : 'free for the rest of today'}
                  </span>
                </span>
                {o.assigned && <Badge variant="secondary">Booked table</Badge>}
              </button>
            ))}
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
