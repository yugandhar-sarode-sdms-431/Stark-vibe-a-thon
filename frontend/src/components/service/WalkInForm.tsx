import { Clock } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { serviceApi } from '@/api/resources'
import type { Reservation, WaitEstimate, WalkInInput } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PHONE_HINT, PHONE_PATTERN } from '@/lib/format'

interface WalkInFormProps {
  maxParty: number
  submitLabel: string
  idPrefix: string
  quote?: boolean
  onSubmit: (input: WalkInInput) => Promise<Reservation | null | boolean>
}

const EMPTY = { guestName: '', guestPhone: '', partySize: '2' }

export function WalkInForm({ maxParty, submitLabel, idPrefix, quote, onSubmit }: WalkInFormProps) {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [estimate, setEstimate] = useState<WaitEstimate | null>(null)
  const partyNow = Number(values.partySize)
  const partyOk = Number.isInteger(partyNow) && partyNow >= 1 && partyNow <= maxParty

  useEffect(() => {
    if (!quote || !partyOk) {
      setEstimate(null)
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      serviceApi
        .waitEstimate(partyNow)
        .then((result) => active && setEstimate(result))
        .catch(() => active && setEstimate(null))
    }, 300)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [quote, partyNow, partyOk])

  const set = (key: keyof typeof EMPTY, value: string) => setValues((v) => ({ ...v, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const party = Number(values.partySize)
    const found: Record<string, string> = {}
    if (values.guestName.trim().length < 2) found.guestName = 'Enter the guest name'
    if (!PHONE_PATTERN.test(values.guestPhone.trim())) found.guestPhone = PHONE_HINT
    if (!Number.isInteger(party) || party < 1 || party > maxParty) found.partySize = `1 to ${maxParty} guests`
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    const ok = await onSubmit({
      guestName: values.guestName.trim(),
      guestPhone: values.guestPhone.trim(),
      partySize: party,
      ...(quote ? { quotedWaitMin: estimate?.minutes ?? null } : {}),
    })
    setBusy(false)
    if (ok) setValues(EMPTY)
  }

  const field = (key: keyof typeof EMPTY) => ({
    id: `${idPrefix}-${key}`,
    value: values[key],
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${idPrefix}-${key}-error` : undefined,
  })
  const error = (key: string) =>
    errors[key] && (
      <p id={`${idPrefix}-${key}-error`} className="text-xs text-destructive">
        {errors[key]}
      </p>
    )

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2">
      <div className="col-span-2 space-y-1">
        <Label htmlFor={`${idPrefix}-guestName`}>Guest name</Label>
        <Input {...field('guestName')} autoComplete="off" placeholder="Rahul Verma" onChange={(e) => set('guestName', e.target.value)} />
        {error('guestName')}
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-guestPhone`}>Mobile</Label>
        <Input {...field('guestPhone')} inputMode="numeric" maxLength={10} placeholder="9876543210" onChange={(e) => set('guestPhone', e.target.value)} />
        {error('guestPhone')}
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-partySize`}>Guests</Label>
        <Input {...field('partySize')} type="number" min={1} max={maxParty} inputMode="numeric" onChange={(e) => set('partySize', e.target.value)} />
        {error('partySize')}
      </div>
      {quote && (
        <p className="col-span-2 flex items-start gap-1.5 text-xs text-muted-foreground" aria-live="polite">
          <Clock className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {!estimate
            ? 'Enter the party size to get a wait quote'
            : estimate.minutes === null
              ? estimate.reason
              : estimate.minutes === 0
                ? `No wait: ${estimate.reason}`
                : `Quote ~${estimate.minutes} min: ${estimate.reason}`}
        </p>
      )}
      <Button type="submit" className="col-span-2" loading={busy}>
        {submitLabel}
      </Button>
    </form>
  )
}
