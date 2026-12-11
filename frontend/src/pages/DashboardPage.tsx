import { CalendarClock, ChartColumn, Hourglass, RefreshCw, TriangleAlert, UserX, Users, Utensils, type LucideIcon } from 'lucide-react'
import { useCallback, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type BarShapeProps, type TooltipContentProps } from 'recharts'
import { serviceApi } from '@/api/resources'
import type { Dashboard, Reservation } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { useServiceActions, type ServiceActions } from '@/components/service/useServiceActions'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useFetch } from '@/hooks/useFetch'
import { formatDateLong, formatMinutes, plural } from '@/lib/format'

type HourRow = Dashboard['coversByHour'][number]

const SERIES = [
  { key: 'served', label: 'Seated or served', swatch: 'bg-chart-1' },
  { key: 'booked', label: 'Still booked', swatch: 'bg-chart-2' },
] as const

function Kpi({ icon: Icon, label, value, children }: { icon: LucideIcon; label: string; value: string; children: ReactNode }) {
  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardDescription className="font-medium text-foreground/80">{label}</CardDescription>
        <span className="flex size-8 items-center justify-center rounded-md bg-accent text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-3xl font-semibold tracking-tight">{value}</p>
        <div className="text-xs text-muted-foreground">{children}</div>
      </CardContent>
    </Card>
  )
}

function ServedShape(props: BarShapeProps) {
  const row = props.payload as HourRow
  return <Rectangle {...props} radius={row.booked > 0 ? 0 : [4, 4, 0, 0]} />
}

function BookedShape(props: BarShapeProps) {
  const row = props.payload as HourRow
  const gap = row.served > 0 && props.height > 2 ? 2 : 0
  return <Rectangle {...props} height={props.height - gap} radius={[4, 4, 0, 0]} />
}

function CoversTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload as HourRow
  return (
    <div className="min-w-40 rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-lg">
      <p className="mb-2 text-sm font-semibold">{label}:00 to {label}:59</p>
      <ul className="space-y-1">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <span className={`size-2.5 rounded-sm ${s.swatch}`} aria-hidden="true" />
              {s.label}
            </span>
            <span className="font-semibold">{row[s.key]}</span>
          </li>
        ))}
        <li className="flex justify-between gap-4 border-t pt-1 font-semibold">
          <span>Total covers</span>
          <span>{row.served + row.booked}</span>
        </li>
      </ul>
    </div>
  )
}

function CoversChart({ rows }: { rows: HourRow[] }) {
  const busiest = rows.reduce<HourRow | null>((best, r) => (!best || r.served + r.booked > best.served + best.booked ? r : best), null)
  const total = rows.reduce((sum, r) => sum + r.served + r.booked, 0)
  return (
    <Card className="xl:col-span-2">
      <CardHeader>
        <CardTitle className="text-base">Covers by hour</CardTitle>
        <CardDescription>
          {total ? `${plural(total, 'guest')} today. Busiest hour ${busiest?.hour}:00 with ${busiest ? busiest.served + busiest.booked : 0}.` : 'No guests expected today yet.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Chart legend">
          {SERIES.map((s) => (
            <li key={s.key} className="inline-flex items-center gap-2">
              <span className={`size-2.5 rounded-sm ${s.swatch}`} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ul>
        <div className="h-64 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} title="Covers by hour today" margin={{ top: 8, right: 4, bottom: 0, left: -20 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="hour" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
            <Tooltip content={CoversTooltip} cursor={{ fill: 'var(--muted)' }} />
            <Bar dataKey="served" name="Seated or served" stackId="covers" fill="var(--chart-1)" maxBarSize={32} shape={ServedShape} />
            <Bar dataKey="booked" name="Still booked" stackId="covers" fill="var(--chart-2)" maxBarSize={32} shape={BookedShape} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="sr-only">
          <caption>Covers by hour today</caption>
          <thead>
            <tr>
              <th scope="col">Hour</th>
              <th scope="col">Seated or served</th>
              <th scope="col">Still booked</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.hour}>
                <th scope="row">{r.hour}:00</th>
                <td>{r.served}</td>
                <td>{r.booked}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}

function Arrivals({ arrivals, actions }: { arrivals: Reservation[]; actions: ServiceActions }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Arriving in the next hour</CardTitle>
        <CardDescription>Seat parties as they walk in.</CardDescription>
      </CardHeader>
      <CardContent>
        {arrivals.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No arrivals in the next hour" message="Late and upcoming bookings show up here." className="py-8" />
        ) : (
          <ul className="divide-y">
            {arrivals.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <span>{r.start_time}</span>
                    <span className="truncate">{r.guest_name}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3" aria-hidden="true" />
                      {r.party_size}
                    </span>
                    {r.table_label && <span>{r.table_label}</span>}
                    {r.late && <StatusBadge status="late" />}
                  </p>
                </div>
                <Button size="sm" onClick={() => actions.openSeat(r)} aria-label={`Seat ${r.guest_name}, party of ${r.party_size}`}>
                  Seat
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading the dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Skeleton className="h-96 rounded-lg xl:col-span-2" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { data, error, loading, reload } = useFetch(serviceApi.dashboard, [], 60_000)
  const refresh = useCallback(() => void reload(true), [reload])
  const { actions, dialogs } = useServiceActions(refresh)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={data ? `${formatDateLong(data.now.date)} · updated ${data.now.time}` : 'How tonight is going'}
        actions={
          <Button variant="outline" onClick={() => reload(true)} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : undefined} aria-hidden="true" />
            Refresh
          </Button>
        }
      />
      {!data ? (
        error ? (
          <EmptyState
            icon={TriangleAlert}
            title="Couldn't load the dashboard"
            message={error}
            action={
              <Button variant="outline" onClick={() => reload()}>
                Try again
              </Button>
            }
          />
        ) : (
          <DashboardSkeleton />
        )
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={Utensils} label="Covers today" value={String(data.covers.served + data.covers.expected)}>
              {data.covers.served} seated or served · {data.covers.expected} still booked
            </Kpi>
            <Kpi icon={ChartColumn} label="Live occupancy" value={`${data.occupancy.pct}%`}>
              <meter className="meter mb-2" min={0} max={data.occupancy.seats} value={data.occupancy.guests} aria-label="Seats occupied right now" />
              {data.occupancy.guests} of {data.occupancy.seats} seats · {data.occupancy.tablesOccupied} of {data.occupancy.tablesTotal} tables
            </Kpi>
            <Kpi icon={Hourglass} label="Waitlist" value={String(data.waitlist.count)}>
              {data.waitlist.count ? `Longest wait ${formatMinutes(data.waitlist.longestWaitMin)}` : 'No one waiting right now'}
            </Kpi>
            <Kpi icon={UserX} label="No-show rate, 30 days" value={`${data.noShow.pct}%`}>
              {data.noShow.noShows} of {plural(data.noShow.total, 'booking')}
            </Kpi>
          </div>
          <div className="grid items-start gap-6 xl:grid-cols-3">
            <CoversChart rows={data.coversByHour} />
            <Arrivals arrivals={data.arrivals} actions={actions} />
          </div>
        </>
      )}
      {dialogs}
    </div>
  )
}
