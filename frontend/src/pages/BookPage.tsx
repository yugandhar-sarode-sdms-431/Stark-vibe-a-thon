import { CalendarCheck, CalendarX, CircleCheck, Clock, Minus, Plus, Users } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { errorMessage, errorStatus, fieldErrors } from '@/api/client'
import { reservationsApi } from '@/api/resources'
import type { Occasion, Reservation, Slot } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { FormField, fieldA11y } from '@/components/FormField'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { RESTAURANT, turnTime } from '@/config/restaurant'
import { STAFF, useAuth } from '@/context/AuthContext'
import { useFetch } from '@/hooks/useFetch'
import { OCCASION_META, PHONE_HINT, PHONE_PATTERN, addDays, formatDateLong, formatMinutes, formatPhone, plural, relativeDay, todayStr } from '@/lib/format'
import { cn } from '@/lib/utils'

type Errors = Partial<Record<'partySize' | 'date' | 'time' | 'guestName' | 'guestPhone' | 'specialRequests', string>>

const OCCASIONS = Object.entries(OCCASION_META) as [Occasion, (typeof OCCASION_META)[Occasion]][]

function SlotChip({ slot, selected, onSelect }: { slot: Slot; selected: boolean; onSelect: (time: string) => void }) {
  const chip = (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={!slot.available}
      onClick={() => slot.available && onSelect(slot.time)}
      className={cn(
        'h-9 rounded-md border text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        slot.available && !selected && 'bg-card hover:border-primary hover:bg-accent',
        selected && 'border-primary bg-primary text-primary-foreground',
        !slot.available && 'cursor-not-allowed border-dashed bg-muted text-muted-foreground line-through',
      )}
    >
      {slot.time}
    </button>
  )
  if (slot.available) return chip
  return (
    <Tooltip>
      <TooltipTrigger asChild>{chip}</TooltipTrigger>
      <TooltipContent>{slot.reason ?? 'Fully booked'}</TooltipContent>
    </Tooltip>
  )
}

function SlotGroup({ title, slots, time, onSelect }: { title: string; slots: Slot[]; time: string | null; onSelect: (time: string) => void }) {
  if (!slots.length) return null
  const open = slots.filter((s) => s.available).length
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">
        {title} · {open ? `${open} open` : 'full'}
      </p>
      <div role="radiogroup" aria-label={`${title} times`} className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6">
        {slots.map((slot) => (
          <SlotChip key={slot.time} slot={slot} selected={slot.time === time} onSelect={onSelect} />
        ))}
      </div>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  )
}

function SuccessCard({ booking, isStaff, onAnother }: { booking: Reservation; isStaff: boolean; onAnother: () => void }) {
  return (
    <Card className="mx-auto w-full max-w-lg">
      <CardContent className="space-y-6 pt-2 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent text-primary">
          <CircleCheck className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Table booked</h2>
          <p className="text-sm text-muted-foreground">
            {isStaff ? `Read the reference to ${booking.guest_name.split(' ')[0]}.` : 'Show this reference when you arrive.'}
          </p>
        </div>
        <p className="text-3xl font-semibold tracking-widest text-primary" aria-label={`Booking reference ${booking.ref_code}`}>
          {booking.ref_code}
        </p>
        <dl className="divide-y rounded-lg border px-4 text-left">
          <SummaryRow label="Date" value={formatDateLong(booking.date)} />
          <SummaryRow label="Time" value={`${booking.start_time} · about ${formatMinutes(booking.duration_min)}`} />
          <SummaryRow label="Guests" value={plural(booking.party_size, 'guest')} />
          <SummaryRow label="Name" value={`${booking.guest_name} · ${formatPhone(booking.guest_phone)}`} />
          {isStaff && booking.table_label && <SummaryRow label="Table" value={`${booking.table_label} · ${booking.table_zone}`} />}
          {booking.occasion !== 'none' && <SummaryRow label="Occasion" value={OCCASION_META[booking.occasion].label} />}
        </dl>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <Button variant="outline" onClick={onAnother}>
            Book another table
          </Button>
          <Button asChild>
            <Link to={isStaff ? (booking.date === todayStr() ? '/service' : '/reservations') : '/my-reservations'}>
              {isStaff ? (booking.date === todayStr() ? 'Back to service' : 'View reservations') : 'View my reservations'}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default function BookPage() {
  const { user } = useAuth()
  const isStaff = Boolean(user && STAFF.includes(user.role))
  const today = todayStr()
  const lastDay = addDays(today, RESTAURANT.bookingWindowDays)

  const [partySize, setPartySize] = useState(2)
  const [date, setDate] = useState(today)
  const [time, setTime] = useState<string | null>(null)
  const [guestName, setGuestName] = useState(isStaff ? '' : (user?.name ?? ''))
  const [guestPhone, setGuestPhone] = useState(isStaff ? '' : (user?.phone ?? ''))
  const [occasion, setOccasion] = useState<Occasion>('none')
  const [specialRequests, setSpecialRequests] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [booked, setBooked] = useState<Reservation | null>(null)

  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today && date <= lastDay
  const slotsState = useFetch(() => (dateOk ? reservationsApi.availability(date, partySize) : Promise.resolve([])), [date, partySize, dateOk])
  const slots = slotsState.data ?? []
  const chosen = slots.find((s) => s.time === time && s.available) ? time : null
  const lunch = slots.filter((s) => s.time < RESTAURANT.lunchEndsAt)
  const dinner = slots.filter((s) => s.time >= RESTAURANT.lunchEndsAt)
  const anyOpen = slots.some((s) => s.available)

  const changeParty = (next: number) => setPartySize(Math.min(RESTAURANT.maxParty, Math.max(RESTAURANT.minParty, next)))

  const review = (event: FormEvent) => {
    event.preventDefault()
    const found: Errors = {}
    if (!dateOk) found.date = `Pick a date between today and ${formatDateLong(lastDay)}`
    if (!chosen) found.time = 'Pick a time'
    if (guestName.trim().length < 2) found.guestName = 'Enter the guest name'
    if (!PHONE_PATTERN.test(guestPhone.trim())) found.guestPhone = PHONE_HINT
    if (specialRequests.length > 300) found.specialRequests = 'Keep requests under 300 characters'
    setErrors(found)
    if (Object.keys(found).length === 0) setReviewing(true)
  }

  const confirm = async () => {
    if (!chosen) return
    setSaving(true)
    try {
      const booking = await reservationsApi.book({
        partySize,
        date,
        time: chosen,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        occasion,
        specialRequests: specialRequests.trim(),
      })
      setBooked(booking)
      setReviewing(false)
      toast.success(`Booked ${booking.start_time} for ${booking.party_size} · ${booking.ref_code}`)
    } catch (err) {
      setErrors(fieldErrors(err))
      setReviewing(false)
      toast.error(errorMessage(err))
      if (errorStatus(err) === 409) void slotsState.reload(true)
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setBooked(null)
    setTime(null)
    setOccasion('none')
    setSpecialRequests('')
    setErrors({})
    if (isStaff) {
      setGuestName('')
      setGuestPhone('')
    }
    void slotsState.reload()
  }

  if (booked) {
    return (
      <div className="space-y-6">
        <PageHeader title="Book a table" description={`${RESTAURANT.name}, ${RESTAURANT.area}`} />
        <SuccessCard booking={booked} isStaff={isStaff} onAnother={reset} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Book a table"
        description={isStaff ? 'Take a phone booking. The smallest free table that fits is assigned automatically.' : `${RESTAURANT.name}, ${RESTAURANT.area} · open 12:00 to 23:00`}
      />

      <form onSubmit={review} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">When and how many</CardTitle>
              <CardDescription>Tables are held for about {formatMinutes(turnTime(partySize))} for a party of {partySize}.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8">
              <div className="space-y-1.5">
                <p id="party-label" className="text-sm font-medium">
                  Guests
                </p>
                <div role="group" aria-labelledby="party-label" className="flex items-center gap-3">
                  <Button type="button" variant="outline" size="icon" aria-label="Fewer guests" disabled={partySize <= RESTAURANT.minParty} onClick={() => changeParty(partySize - 1)}>
                    <Minus />
                  </Button>
                  <output aria-live="polite" className="w-16 text-center text-2xl font-semibold">
                    {partySize}
                  </output>
                  <Button type="button" variant="outline" size="icon" aria-label="More guests" disabled={partySize >= RESTAURANT.maxParty} onClick={() => changeParty(partySize + 1)}>
                    <Plus />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">More than {RESTAURANT.maxParty}? Call us for group events.</p>
              </div>
              <FormField id="book-date" label="Date" error={errors.date} hint={dateOk ? formatDateLong(date) : undefined}>
                <div className="flex flex-wrap gap-2">
                  <Input
                    {...fieldA11y('book-date', errors.date, dateOk)}
                    className="min-w-40 flex-1"
                    type="date"
                    min={today}
                    max={lastDay}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                  {[today, addDays(today, 1)].map((day) => (
                    <Button key={day} type="button" variant={date === day ? 'secondary' : 'ghost'} className="shrink-0 px-2.5" onClick={() => setDate(day)} aria-pressed={date === day}>
                      {relativeDay(day)}
                    </Button>
                  ))}
                </div>
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pick a time</CardTitle>
              <CardDescription>Greyed-out times are full. Hover or focus one to see why.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {slotsState.loading && !slotsState.data ? (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" aria-busy="true" aria-label="Loading times">
                  {Array.from({ length: 12 }, (_, i) => (
                    <Skeleton key={i} className="h-9" />
                  ))}
                </div>
              ) : slotsState.error ? (
                <EmptyState
                  icon={CalendarX}
                  title="Couldn't load times"
                  message={slotsState.error}
                  action={
                    <Button type="button" variant="outline" onClick={() => slotsState.reload()}>
                      Try again
                    </Button>
                  }
                />
              ) : !dateOk ? (
                <EmptyState icon={CalendarX} title="Pick a date in the booking window" message={`We take bookings from today until ${formatDateLong(lastDay)}.`} />
              ) : !anyOpen ? (
                <EmptyState
                  icon={CalendarX}
                  title={slots.length ? `Fully booked for ${partySize}` : 'No more times today'}
                  message={slots.length ? 'Try a smaller party or another day.' : 'The last seating has passed. Tomorrow is wide open.'}
                  action={
                    <Button type="button" variant="outline" onClick={() => setDate(addDays(date, 1))} disabled={addDays(date, 1) > lastDay}>
                      Try the next day
                    </Button>
                  }
                />
              ) : (
                <div className={cn('space-y-4', slotsState.loading && 'opacity-60')} aria-busy={slotsState.loading}>
                  <SlotGroup title="Lunch" slots={lunch} time={chosen} onSelect={setTime} />
                  <SlotGroup title="Dinner" slots={dinner} time={chosen} onSelect={setTime} />
                </div>
              )}
              {errors.time && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.time}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{isStaff ? 'Guest details' : 'Your details'}</CardTitle>
              <CardDescription>{isStaff ? 'Saved as a phone booking.' : 'We use these to hold your table.'}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField id="book-name" label="Name" error={errors.guestName}>
                <Input {...fieldA11y('book-name', errors.guestName)} autoComplete={isStaff ? 'off' : 'name'} value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              </FormField>
              <FormField id="book-phone" label="Mobile" error={errors.guestPhone}>
                <Input
                  {...fieldA11y('book-phone', errors.guestPhone)}
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete={isStaff ? 'off' : 'tel-national'}
                  placeholder="9876543210"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                />
              </FormField>
              <FormField id="book-occasion" label="Occasion" optional>
                <Select value={occasion} onValueChange={(value) => setOccasion(value as Occasion)}>
                  <SelectTrigger id="book-occasion" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OCCASIONS.map(([value, meta]) => (
                      <SelectItem key={value} value={value}>
                        {meta.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                id="book-requests"
                label="Requests"
                optional
                className="sm:col-span-2"
                error={errors.specialRequests}
                hint={`${specialRequests.length}/300 · allergies, high chair, quiet corner`}
              >
                <Textarea
                  {...fieldA11y('book-requests', errors.specialRequests, true)}
                  rows={3}
                  maxLength={300}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                />
              </FormField>
            </CardContent>
          </Card>
        </div>

        <Card className="lg:sticky lg:top-20">
          <CardHeader>
            <CardTitle className="text-base">Your booking</CardTitle>
            <CardDescription>Check the details, then confirm.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-2">
                <Users className="size-4 text-muted-foreground" aria-hidden="true" />
                {plural(partySize, 'guest')}
              </li>
              <li className="flex items-center gap-2">
                <CalendarCheck className="size-4 text-muted-foreground" aria-hidden="true" />
                {dateOk ? formatDateLong(date) : 'Pick a date'}
              </li>
              <li className="flex items-center gap-2">
                <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
                {chosen ? `${chosen} · about ${formatMinutes(turnTime(partySize))}` : 'Pick a time'}
              </li>
            </ul>
            <Button type="submit" size="lg" className="w-full">
              Review booking
            </Button>
          </CardContent>
        </Card>
      </form>

      <Dialog open={reviewing} onOpenChange={(open) => !saving && setReviewing(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm this booking?</DialogTitle>
            <DialogDescription>We hold the table for about {formatMinutes(turnTime(partySize))}.</DialogDescription>
          </DialogHeader>
          <dl className="divide-y rounded-lg border px-4">
            <SummaryRow label="Date" value={formatDateLong(date)} />
            <SummaryRow label="Time" value={chosen} />
            <SummaryRow label="Guests" value={plural(partySize, 'guest')} />
            <SummaryRow label="Name" value={`${guestName.trim()} · ${formatPhone(guestPhone.trim())}`} />
            {occasion !== 'none' && <SummaryRow label="Occasion" value={OCCASION_META[occasion].label} />}
            {specialRequests.trim() && <SummaryRow label="Requests" value={specialRequests.trim()} />}
          </dl>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewing(false)} disabled={saving}>
              Back
            </Button>
            <Button size="lg" onClick={confirm} loading={saving}>
              Confirm booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
