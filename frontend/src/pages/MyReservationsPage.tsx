import { CalendarPlus, CalendarX, Clock, History, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { reservationsApi } from '@/api/resources'
import type { Reservation } from '@/api/types'
import { ConfirmDialog, type ConfirmRequest } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useFetch } from '@/hooks/useFetch'
import { OCCASION_META, formatDateLong, formatMinutes, hasStarted, plural, relativeDay } from '@/lib/format'
import { act } from '@/lib/utils'

const byStart = (a: Reservation, b: Reservation) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`)

function ReservationCard({ r, onCancel }: { r: Reservation; onCancel?: (r: Reservation) => void }) {
  const occasion = OCCASION_META[r.occasion]
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-4">
          <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-accent py-2 text-primary">
            <span className="text-xs font-medium">{relativeDay(r.date).split(',')[0]}</span>
            <span className="text-lg leading-tight font-semibold">{r.start_time}</span>
          </div>
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              {formatDateLong(r.date)}
              <StatusBadge status={r.status} />
            </p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Users className="size-3" aria-hidden="true" />
                {plural(r.party_size, 'guest')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" aria-hidden="true" />
                about {formatMinutes(r.duration_min)}
              </span>
              <span>Ref {r.ref_code}</span>
              {occasion.icon && (
                <span className="inline-flex items-center gap-1 text-foreground/80">
                  <occasion.icon className="size-3" aria-hidden="true" />
                  {occasion.label}
                </span>
              )}
            </p>
            {r.special_requests && <p className="text-xs text-foreground/80">Note: {r.special_requests}</p>}
          </div>
        </div>
        {onCancel && (
          <Button variant="outline" className="self-start sm:self-center" onClick={() => onCancel(r)}>
            Cancel booking
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

export default function MyReservationsPage() {
  const { data, error, loading, reload } = useFetch(reservationsApi.mine, [])
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const all = data ?? []
  const upcoming = all.filter((r) => r.status === 'booked' && !hasStarted(r)).sort(byStart)
  const past = all.filter((r) => !upcoming.includes(r)).sort((a, b) => byStart(b, a))

  const askCancel = (r: Reservation) =>
    setConfirm({
      title: 'Cancel this booking?',
      description: `${formatDateLong(r.date)} at ${r.start_time} for ${plural(r.party_size, 'guest')}. The table is released for other guests.`,
      confirmLabel: 'Cancel booking',
      destructive: true,
      action: async () => {
        const ok = await act(reservationsApi.setStatus(r.id, 'cancelled'), `Booking ${r.ref_code} cancelled`)
        if (ok) void reload(true)
        return ok !== null
      },
    })

  const bookAction = (
    <Button asChild>
      <Link to="/book">
        <CalendarPlus aria-hidden="true" />
        Book a table
      </Link>
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="My reservations" description="Your upcoming tables and past visits to Saffron & Sage." actions={bookAction} />
      {loading && !data ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading your reservations">
          <Skeleton className="h-9 w-56" />
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : error && !data ? (
        <EmptyState
          icon={CalendarX}
          title="Couldn't load your reservations"
          message={error}
          action={
            <Button variant="outline" onClick={() => reload()}>
              Try again
            </Button>
          }
        />
      ) : (
        <Tabs defaultValue="upcoming">
          <TabsList>
            <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
            <TabsTrigger value="past">Past ({past.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="upcoming" className="mt-4 space-y-3">
            {upcoming.length ? (
              upcoming.map((r) => <ReservationCard key={r.id} r={r} onCancel={askCancel} />)
            ) : (
              <EmptyState icon={CalendarPlus} title="No upcoming tables" message="Book a table and it shows up here with its reference." action={bookAction} />
            )}
          </TabsContent>
          <TabsContent value="past" className="mt-4 space-y-3">
            {past.length ? (
              past.map((r) => <ReservationCard key={r.id} r={r} />)
            ) : (
              <EmptyState icon={History} title="No past visits yet" message="Completed, cancelled and missed bookings appear here." />
            )}
          </TabsContent>
        </Tabs>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  )
}
