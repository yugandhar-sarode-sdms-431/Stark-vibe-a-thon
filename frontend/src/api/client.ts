import axios, { type AxiosError } from 'axios'
import type { ApiErrorBody } from './types'

const TOKEN_KEY = 'seatwise.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

let unauthorizedHandler: (() => void) | null = null
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler
}

export const api = axios.create({ baseURL: '/api', timeout: 15_000 })

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const isLogin = error.config?.url?.startsWith('/auth/login')
    if (error.response?.status === 401 && tokenStore.get() && !isLogin) {
      tokenStore.clear()
      unauthorizedHandler?.()
    }
    return Promise.reject(error)
  },
)

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (error.response?.data?.error) return error.response.data.error
    if (!error.response) return 'Cannot reach the SeatWise server. Is it running?'
  }
  return fallback
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return {}
  const details = error.response?.data?.details
  if (!Array.isArray(details)) return {}
  const entries = details
    .filter((d): d is { field: string; message: string } => typeof d?.field === 'string' && typeof d?.message === 'string')
    .map((d) => [d.field, d.message])
  return Object.fromEntries(entries)
}

export const errorStatus = (error: unknown) => (axios.isAxiosError(error) ? error.response?.status : undefined)
