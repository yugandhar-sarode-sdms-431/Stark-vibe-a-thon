import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { setUnauthorizedHandler, tokenStore } from '@/api/client'
import { authApi } from '@/api/resources'
import type { Role, User } from '@/api/types'

interface AuthValue {
  user: User | null
  ready: boolean
  expired: boolean
  login: (email: string, password: string) => Promise<User>
  register: (body: { name: string; email: string; password: string; phone: string }) => Promise<User>
  logout: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

export const STAFF: Role[] = ['admin', 'host']
export const homeFor = (role: Role) => (role === 'customer' ? '/book' : '/service')

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(() => !tokenStore.get())
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (!tokenStore.get()) return
    authApi
      .me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      setExpired(true)
      navigate('/login', { replace: true, state: { expired: true } })
    })
    return () => setUnauthorizedHandler(null)
  }, [navigate])

  const startSession = useCallback((token: string, next: User) => {
    tokenStore.set(token)
    setExpired(false)
    setUser(next)
    return next
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login(email, password)
      return startSession(session.token, session.user)
    },
    [startSession],
  )

  const register = useCallback(
    async (body: { name: string; email: string; password: string; phone: string }) => {
      const session = await authApi.register(body)
      return startSession(session.token, session.user)
    },
    [startSession],
  )

  const logout = useCallback(() => {
    tokenStore.clear()
    setExpired(false)
    setUser(null)
    navigate('/login', { replace: true })
  }, [navigate])

  const value = useMemo(() => ({ user, ready, expired, login, register, logout }), [user, ready, expired, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
