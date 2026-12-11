import { CircleAlert, ConciergeBell, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { errorMessage } from '@/api/client'
import type { Role } from '@/api/types'
import { FormField, fieldA11y } from '@/components/FormField'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { homeFor, useAuth } from '@/context/AuthContext'
import { ROLE_LABEL } from '@/lib/format'

const DEMO_PASSWORD = '123456'

const DEMO_ACCOUNTS: { role: Role; name: string; email: string; icon: LucideIcon; hint: string }[] = [
  { role: 'admin', name: 'Yugandhar Sarode', email: 'yugandhar@yopmail.com', icon: ShieldCheck, hint: 'Tables, users, every screen' },
  { role: 'host', name: 'Kundansing Gahirwar', email: 'kundansing@yopmail.com', icon: ConciergeBell, hint: 'Runs the floor tonight' },
  { role: 'customer', name: 'Kunal Mane', email: 'kunal@yopmail.com', icon: UserRound, hint: 'Books and manages a table' },
]

export default function LoginPage() {
  const { login, expired: sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const expired = sessionExpired || Boolean((location.state as { expired?: boolean } | null)?.expired)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const signIn = async (address: string, secret: string, key: string) => {
    setBusy(key)
    setFormError(null)
    try {
      const user = await login(address, secret)
      navigate(homeFor(user.role), { replace: true })
    } catch (err) {
      setFormError(errorMessage(err))
      setBusy(null)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found: Record<string, string> = {}
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = 'Enter your email address'
    if (!password) found.password = 'Enter your password'
    setErrors(found)
    if (!Object.keys(found).length) void signIn(email.trim(), password, 'form')
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
          <p className="text-sm text-muted-foreground">Log in to book a table or run tonight&apos;s service.</p>
        </div>

        {(expired || formError) && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-primary/30 bg-accent p-3 text-sm text-accent-foreground">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            {formError ?? 'Your session expired. Please log in again.'}
          </div>
        )}

        <form onSubmit={submit} noValidate className="space-y-4">
          <FormField id="email" label="Email" error={errors.email}>
            <Input
              {...fieldA11y('email', errors.email)}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>
          <FormField id="password" label="Password" error={errors.password}>
            <Input
              {...fieldA11y('password', errors.password)}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>
          <Button type="submit" size="lg" className="w-full" loading={busy === 'form'} disabled={busy !== null}>
            Log in
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          New to DineSync?{' '}
          <Link to="/register" className="font-medium text-primary underline-offset-4 hover:underline">
            Create an account
          </Link>
        </p>

        <section aria-labelledby="demo-title" className="space-y-3 rounded-lg border bg-card p-4 shadow-sm">
          <div>
            <h3 id="demo-title" className="text-sm font-semibold">
              Demo accounts
            </h3>
            <p className="text-xs text-muted-foreground">One click logs you in. Every demo password is {DEMO_PASSWORD}.</p>
          </div>
          <ul className="grid gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.role}>
                <Button
                  variant="outline"
                  className="h-auto w-full justify-start gap-3 py-2.5 text-left"
                  loading={busy === account.role}
                  disabled={busy !== null}
                  onClick={() => signIn(account.email, DEMO_PASSWORD, account.role)}
                  aria-label={`Log in as ${account.name}, ${ROLE_LABEL[account.role]}`}
                >
                  {busy !== account.role && (
                    <span className="flex size-8 items-center justify-center rounded-md bg-accent text-primary">
                      <account.icon aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      {ROLE_LABEL[account.role]} · {account.name}
                    </span>
                    <span className="block truncate text-xs font-normal text-muted-foreground">
                      {account.email} · {account.hint}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AuthLayout>
  )
}
