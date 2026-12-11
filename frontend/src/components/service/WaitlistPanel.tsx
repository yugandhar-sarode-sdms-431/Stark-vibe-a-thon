import { Hourglass } from 'lucide-react'
import type { Reservation } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ReservationLine } from '@/components/service/ReservationLine'
import type { ServiceActions } from '@/components/service/useServiceActions'
import { WalkInForm } from '@/components/service/WalkInForm'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatMinutes } from '@/lib/format'

interface WaitlistPanelProps {
  waitlist: Reservation[]
  maxParty: number
  actions: ServiceActions
  idPrefix: string
}

export function WaitlistPanel({ waitlist, maxParty, actions, idPrefix }: WaitlistPanelProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-muted/50 p-3">
        <p className="mb-2 text-sm font-semibold">Add a walk-in</p>
        <WalkInForm maxParty={maxParty} idPrefix={idPrefix} submitLabel="Add to waitlist" quote onSubmit={actions.addWalkIn} />
      </div>
      {waitlist.length === 0 ? (
        <EmptyState icon={Hourglass} title="No one is waiting" message="Walk-ins you add appear here in arrival order." />
      ) : (
        <ul className="space-y-2" aria-label="Waitlist">
          {waitlist.map((r, index) => (
            <ReservationLine
              key={r.id}
              r={r}
              lead={`${index + 1}.`}
              badge={
                <span className="flex flex-col items-end gap-1">
                  <StatusBadge status="waiting" label={`Waiting ${formatMinutes(r.waited_min ?? 0)}`} />
                  {r.quoted_wait_min !== null && <span className="text-xs text-muted-foreground">Quoted ~{r.quoted_wait_min}m</span>}
                </span>
              }
              actions={
                <>
                  <Button size="sm" onClick={() => actions.openSeat(r)}>
                    Seat
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => actions.left(r)}>
                    Left
                  </Button>
                </>
              }
            />
          ))}
        </ul>
      )}
    </div>
  )
}
