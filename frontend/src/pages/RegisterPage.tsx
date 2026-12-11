import { CircleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage, errorStatus, fieldErrors } from '@/api/client'
import { FormField, fieldA11y } from '@/components/FormField'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { homeFor, useAuth } from '@/context/AuthContext'
import { PHONE_HINT, PHONE_PATTERN } from '@/lib/format'

const EMPTY = { name: '', email: '', password: '', phone: '' }
type Values = typeof EMPTY

function validate(values: Values) {
  const found: Partial<Record<keyof Values, string>> = {}
  if (values.name.trim().length < 2) found.name = 'Enter your full name'
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = 'Enter a valid email address'
  if (values.password.length < 6) found.password = 'Use at least 6 characters'
  if (values.phone.trim() && !PHONE_PATTERN.test(values.phone.trim())) found.phone = PHONE_HINT
  return found
}

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const bind = (key: keyof Values, hint?: string) => ({
    ...fieldA11y(`register-${key}`, errors[key], hint),
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
  })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validate(values)
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const user = await register({ name: values.name.trim(), email: values.email.trim(), password: values.password, phone: values.phone.trim() })
      navigate(homeFor(user.role), { replace: true })
    } catch (err) {
      const fields = fieldErrors(err)
      if (errorStatus(err) === 409) setErrors({ email: errorMessage(err) })
      else if (Object.keys(fields).length) setErrors(fields)
      else setFormError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight">Create your account</h2>
          <p className="text-sm text-muted-foreground">Book a table at Saffron &amp; Sage in under a minute.</p>
        </div>
        {formError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-primary/30 bg-accent p-3 text-sm text-accent-foreground">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            {formError}
          </div>
        )}
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormField id="register-name" label="Full name" error={errors.name}>
            <Input {...bind('name')} autoComplete="name" placeholder="Priya Nair" />
          </FormField>
          <FormField id="register-email" label="Email" error={errors.email}>
            <Input {...bind('email')} type="email" autoComplete="email" placeholder="you@example.com" />
          </FormField>
          <FormField id="register-password" label="Password" error={errors.password} hint="At least 6 characters">
            <Input {...bind('password', 'At least 6 characters')} type="password" autoComplete="new-password" />
          </FormField>
          <FormField id="register-phone" label="Mobile" optional error={errors.phone} hint="We use it to confirm your bookings">
            <Input
              {...bind('phone', 'We use it to confirm your bookings')}
              inputMode="numeric"
              maxLength={10}
              autoComplete="tel-national"
              placeholder="9876543210"
            />
          </FormField>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Create account
          </Button>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
