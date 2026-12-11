import { CalendarPlus, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { serviceApi } from '@/api/resources'
import type { Floor } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { FloorView } from '@/components/service/FloorView'
import { TableSheet } from '@/components/service/TableSheet'
import { UpcomingList } from '@/components/service/UpcomingList'
import { useServiceActions, type ServiceActions } from '@/components/service/useServiceActions'
import { WaitlistPanel } from '@/components/service/WaitlistPanel'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RESTAURANT } from '@/config/restaurant'
import { useAuth } from '@/context/AuthContext'
import { useFetch } from '@/hooks/useFetch'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { formatDateLong } from '@/lib/format'
import { FLOOR_STATUSES, statusMeta } from '@/lib/status'

const POLL_MS = 30_000

function FloorSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading the floor">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-6 w-28 rounded-full" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          {Array.from({ length: 2 }, (_, zone) => (
            <div key={zone} className="space-y-2.5">
              <Skeleton className="h-5 w-24" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-32 rounded-lg" />
                ))}
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="hidden h-96 rounded-lg xl:block" />
      </div>
    </div>
  )
}

function StatusStrip({ floor }: { floor: Floor }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Tables by status">
      {FLOOR_STATUSES.map((status) => {
        const count = floor.tables.filter((t) => t.status === status).length
        return (
          <li key={status}>
            <StatusBadge status={status} label={`${count} ${statusMeta(status).label.toLowerCase()}`} />
          </li>
        )
      })}
    </ul>
  )
}

function SidePanel({ floor, actions, idPrefix }: { floor: Floor; actions: ServiceActions; idPrefix: string }) {
  return (
    <>
      <TabsContent value="upcoming" className="mt-3">
        <UpcomingList reservations={floor.upcoming} actions={actions} />
      </TabsContent>
      <TabsContent value="waitlist" className="mt-3">
        <WaitlistPanel waitlist={floor.waitlist} maxParty={RESTAURANT.maxParty} actions={actions} idPrefix={idPrefix} />
      </TabsContent>
    </>
  )
}

export default function ServicePage() {
  const { user } = useAuth()
  const { data: floor, error, loading, reload } = useFetch(serviceApi.floor, [], POLL_MS)
  const refresh = useCallback(() => void reload(true), [reload])
  const { actions, dialogs } = useServiceActions(refresh)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tab, setTab] = useState('upcoming')
  const [mobileTab, setMobileTab] = useState('floor')
  const wide = useMediaQuery('(min-width: 1280px)')

  const selected = floor?.tables.find((t) => t.id === selectedId) ?? null
  const lateCount = floor?.upcoming.filter((r) => r.late).length ?? 0
  const upcomingLabel = `Upcoming (${floor?.upcoming.length ?? 0})`
  const waitlistLabel = `Waitlist (${floor?.waitlist.length ?? 0})`

  const header = (
    <PageHeader
      title="Service"
      description={
        floor
          ? `${formatDateLong(floor.now.date)} · ${floor.now.time} · ${floor.tables.filter((t) => t.status === 'available').length} tables free${lateCount ? ` · ${lateCount} late` : ''}`
          : `${RESTAURANT.name} live floor`
      }
      actions={
        <>
          <Button variant="outline" onClick={() => reload(true)} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : undefined} aria-hidden="true" />
            Refresh
          </Button>
          <Button asChild>
            <Link to="/book">
              <CalendarPlus aria-hidden="true" />
              Phone booking
            </Link>
          </Button>
        </>
      }
    />
  )

  if (!floor) {
    return (
      <div className="space-y-6">
        {header}
        {error ? (
          <EmptyState
            icon={TriangleAlert}
            title="Couldn't load the floor"
            message={error}
            action={
              <Button variant="outline" onClick={() => reload()}>
                Try again
              </Button>
            }
          />
        ) : (
          <FloorSkeleton />
        )}
      </div>
    )
  }

  const floorView = <FloorView tables={floor.tables} onSelect={(t) => setSelectedId(t.id)} />

  return (
    <div className="space-y-5">
      {header}
      <StatusStrip floor={floor} />
      {error && (
        <p role="status" className="text-xs text-muted-foreground">
          Couldn&apos;t refresh just now: {error} Showing the last known floor.
        </p>
      )}

      {wide ? (
        <div className="grid grid-cols-[minmax(0,1fr)_22rem] items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_24rem]">
          {floorView}
          <Card className="sticky top-20 max-h-[calc(100svh-6rem)] gap-0 overflow-y-auto p-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="w-full">
                <TabsTrigger value="upcoming">{upcomingLabel}</TabsTrigger>
                <TabsTrigger value="waitlist">{waitlistLabel}</TabsTrigger>
              </TabsList>
              <SidePanel floor={floor} actions={actions} idPrefix="walkin-side" />
            </Tabs>
          </Card>
        </div>
      ) : (
        <Tabs value={mobileTab} onValueChange={setMobileTab}>
          <TabsList className="w-full">
            <TabsTrigger value="floor">Floor</TabsTrigger>
            <TabsTrigger value="upcoming">{upcomingLabel}</TabsTrigger>
            <TabsTrigger value="waitlist">{waitlistLabel}</TabsTrigger>
          </TabsList>
          <TabsContent value="floor" className="mt-3">
            {floorView}
          </TabsContent>
          <SidePanel floor={floor} actions={actions} idPrefix="walkin-tab" />
        </Tabs>
      )}

      <TableSheet table={selected} waitlist={floor.waitlist} nowTime={floor.now.time} isAdmin={user?.role === 'admin'} actions={actions} onClose={() => setSelectedId(null)} />
      {dialogs}
    </div>
  )
}
