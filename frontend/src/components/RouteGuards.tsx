import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import type { Role } from '@/api/types'
import { homeFor, useAuth } from '@/context/AuthContext'

export function FullPageLoader() {
  return (
    <div className="flex min-h-svh items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
    </div>
  )
}

export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, ready } = useAuth()
  if (!ready) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return children
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  if (!ready) return <FullPageLoader />
  if (user) return <Navigate to={homeFor(user.role)} replace />
  return children
}

export function HomeRedirect() {
  const { user, ready } = useAuth()
  if (!ready) return <FullPageLoader />
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />
}
