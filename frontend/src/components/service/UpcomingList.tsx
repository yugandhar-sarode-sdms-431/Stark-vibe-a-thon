import { CalendarPlus } from 'lucide-react'
import { Link } from 'react-router'
import type { Reservation } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ReservationLine } from '@/components/service/ReservationLine'
import type { ServiceActions } from '@/components/service/useServiceActions'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatMinutes } from '@/lib/format'

function timingBadge(r: Reservation) {
  const until = r.minutes_until ?? 0
  if (r.late) return <StatusBadge status="late" label={`Late ${formatMinutes(-until)}`} />
  if (until <= 0) return <StatusBadge status="booked" label="Due now" />
  if (until <= 30) return <StatusBadge status="reserved_soon" label={`In ${formatMinutes(until)}`} />
  return null
}

export function UpcomingList({ reservations, actions }: { reservations: Reservation[]; actions: ServiceActions }) {
  if (!reservations.length) {
    return (
      <EmptyState
        icon={CalendarPlus}
        title="No more bookings today"
        message="Phone bookings and online reservations for today appear here."
        action={
          <Button variant="outline" asChild>
            <Link to="/book">Take a phone booking</Link>
          </Button>
        }
      />
    )
  }
  return (
    <ul className="space-y-2" aria-label="Upcoming bookings today">
      {reservations.map((r) => (
        <ReservationLine
          key={r.id}
          r={r}
          lead={r.start_time}
          badge={timingBadge(r)}
          actions={
            <>
              <Button size="sm" onClick={() => actions.openSeat(r)}>
                Seat
              </Button>
              {(r.minutes_until ?? 1) <= 0 && (
                <Button size="sm" variant="outline" onClick={() => actions.noShow(r)}>
                  No-show
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => actions.cancel(r)}>
                Cancel
              </Button>
            </>
          }
        />
      ))}
    </ul>
  )
}
