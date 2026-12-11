import { CheckCheck, Phone, Sparkles, Users, Wrench } from 'lucide-react'
import { useRef } from 'react'
import type { FloorTable, Reservation } from '@/api/types'
import type { ServiceActions } from '@/components/service/useServiceActions'
import { WalkInForm } from '@/components/service/WalkInForm'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { RESTAURANT, turnTime } from '@/config/restaurant'
import { OCCASION_META, formatMinutes, formatPhone, hasStarted, toMin } from '@/lib/format'

interface TableSheetProps {
  table: FloorTable | null
  waitlist: Reservation[]
  nowTime: string
  isAdmin: boolean
  actions: ServiceActions
  onClose: () => void
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

export function TableSheet({ table, waitlist, nowTime, isAdmin, actions, onClose }: TableSheetProps) {
  const last = useRef(table)
  if (table) last.current = table
  const t = table ?? last.current
  const canSeat = t?.status === 'available' || t?.status === 'reserved_soon'
  const next = t?.next ?? null
  const minutesFree = next ? toMin(next.start_time) - toMin(nowTime) : Number.POSITIVE_INFINITY
  const walkInMax = t
    ? (Array.from({ length: t.capacity }, (_, i) => t.capacity - i).find((size) => turnTime(size) + RESTAURANT.cleaningBufferMin <= minutesFree) ?? 0)
    : 0
  const fits = waitlist.filter((r) => r.party_size <= walkInMax)

  const seatWalkIn = async (input: Parameters<ServiceActions['addWalkIn']>[0]) => {
    if (!t) return false
    const created = await actions.addWalkIn(input)
    if (!created) return false
    await actions.seatAt(created, t)
    onClose()
    return true
  }

  return (
    <Sheet open={table !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {t && (
          <>
            <SheetHeader className="border-b pr-12">
              <div className="flex items-center gap-2">
                <SheetTitle className="text-lg">{t.label}</SheetTitle>
                <StatusBadge status={t.status} />
              </div>
              <SheetDescription>
                {t.zone} · {t.capacity} seats{t.notes ? ` · ${t.notes}` : ''}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-4">
              {t.current && (
                <Section title="Seated now">
                  <div className="space-y-2 rounded-lg border bg-card p-3 text-sm">
                    <p className="font-semibold">{t.current.guest_name}</p>
                    <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3" aria-hidden="true" />
                        {t.current.party_size} guests
                      </span>
                      <span>
                        Seated {t.current.seated_at?.slice(11)} · {formatMinutes(t.current.minutes_seated)} of ~{formatMinutes(t.current.duration_min)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="size-3" aria-hidden="true" />
                        {formatPhone(t.current.guest_phone)}
                      </span>
                    </p>
                    {t.current.occasion !== 'none' && <p className="text-xs">{OCCASION_META[t.current.occasion].label}</p>}
                    {t.current.special_requests && <p className="text-xs text-foreground/80">Note: {t.current.special_requests}</p>}
                  </div>
                  <Button size="lg" className="w-full" onClick={() => actions.complete(t.current!).then((ok) => ok && onClose())}>
                    <CheckCheck aria-hidden="true" />
                    Complete and clear table
                  </Button>
                </Section>
              )}

              {t.status === 'cleaning' && (
                <Section title="Being reset">
                  <p className="text-sm text-muted-foreground">The last party has left. Mark the table ready once it is cleaned and set.</p>
                  <Button size="lg" className="w-full" onClick={() => actions.setTableState(t, 'available').then((ok) => ok && onClose())}>
                    <Sparkles aria-hidden="true" />
                    Mark ready
                  </Button>
                </Section>
              )}

              {t.status === 'out_of_service' && (
                <Section title="Out of service">
                  <p className="text-sm text-muted-foreground">{t.notes || 'This table is not available for guests.'}</p>
                  {isAdmin ? (
                    <Button className="w-full" variant="outline" onClick={() => actions.setTableState(t, 'available').then((ok) => ok && onClose())}>
                      Return to service
                    </Button>
                  ) : (
                    <p className="text-xs text-muted-foreground">Ask an admin to return it to service.</p>
                  )}
                </Section>
              )}

              {canSeat && next && (
                <Section title={next.late ? 'Late booking' : 'Next booking'}>
                  <div className="space-y-1 rounded-lg border bg-card p-3 text-sm">
                    <p className="font-semibold">
                      {next.start_time} · {next.guest_name} ({next.party_size})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {next.ref_code} · {formatPhone(next.guest_phone)}
                    </p>
                    {next.special_requests && <p className="text-xs text-foreground/80">Note: {next.special_requests}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => actions.seatAt(next, t).then((ok) => ok && onClose())}>Seat {next.guest_name.split(' ')[0]} now</Button>
                    {hasStarted(next) && (
                      <Button variant="outline" onClick={() => actions.noShow(next)}>
                        No-show
                      </Button>
                    )}
                    <Button variant="ghost" onClick={() => actions.cancel(next)}>
                      Cancel booking
                    </Button>
                  </div>
                </Section>
              )}

              {canSeat && (
                <Section title="Seat a walk-in here">
                  {walkInMax > 0 ? (
                    <>
                      {next && walkInMax < t.capacity && (
                        <p className="text-xs text-muted-foreground">
                          Up to {walkInMax} guests can sit here before the {next.start_time} booking.
                        </p>
                      )}
                      <WalkInForm maxParty={walkInMax} idPrefix={`sheet-${t.id}`} submitLabel={`Seat at ${t.label}`} onSubmit={seatWalkIn} />
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Held for the {next?.start_time} booking, so there is no time to seat a walk-in here. Add them to the waitlist instead.
                    </p>
                  )}
                </Section>
              )}

              {canSeat && fits.length > 0 && (
                <Section title="From the waitlist">
                  <ul className="space-y-2">
                    {fits.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3 text-sm">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{r.guest_name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {r.party_size} guests · waiting {formatMinutes(r.waited_min ?? 0)}
                          </span>
                        </span>
                        <Button size="sm" onClick={() => actions.seatAt(r, t).then((ok) => ok && onClose())}>
                          Seat here
                        </Button>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              <Section title="Today on this table">
                {t.bookings.length ? (
                  <ul className="divide-y rounded-lg border bg-card text-sm">
                    {t.bookings.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span>
                          <span className="font-medium">{r.start_time}</span> · {r.guest_name} ({r.party_size})
                        </span>
                        {r.late && <StatusBadge status="late" />}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No more bookings on {t.label} today.</p>
                )}
              </Section>

              {isAdmin && t.status !== 'out_of_service' && !t.current && (
                <>
                  <Separator />
                  <Button variant="outline" className="w-full" onClick={() => actions.outOfService(t)}>
                    <Wrench aria-hidden="true" />
                    Set out of service
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
