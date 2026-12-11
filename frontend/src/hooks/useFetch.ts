import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '@/api/client'

export function useFetch<T>(loader: () => Promise<T>, deps: unknown[] = [], pollMs?: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const loaderRef = useRef(loader)
  const seq = useRef(0)

  useEffect(() => {
    loaderRef.current = loader
  })

  const reload = useCallback(async (silent = false) => {
    const id = ++seq.current
    if (!silent) setLoading(true)
    try {
      const result = await loaderRef.current()
      if (id === seq.current) {
        setData(result)
        setError(null)
      }
    } catch (err) {
      if (id === seq.current) setError(errorMessage(err))
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, deps)

  useEffect(() => {
    if (!pollMs) return
    const timer = window.setInterval(() => {
      if (!document.hidden) void reload(true)
    }, pollMs)
    return () => window.clearInterval(timer)
  }, [pollMs, reload])

  return { data, error, loading, reload }
}
