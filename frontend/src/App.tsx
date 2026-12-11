import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { GuestOnly, HomeRedirect, RequireAuth } from '@/components/RouteGuards'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, STAFF } from '@/context/AuthContext'
import BookPage from '@/pages/BookPage'
import LoginPage from '@/pages/LoginPage'
import MyReservationsPage from '@/pages/MyReservationsPage'
import NotFoundPage from '@/pages/NotFoundPage'
import RegisterPage from '@/pages/RegisterPage'
import ReservationsPage from '@/pages/ReservationsPage'
import ServicePage from '@/pages/ServicePage'
import TablesPage from '@/pages/TablesPage'
import UsersPage from '@/pages/UsersPage'

const DashboardPage = lazy(() => import('@/pages/DashboardPage'))

export default function App() {
  return (
    <AuthProvider>
      <TooltipProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          <Route element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route path="/book" element={<BookPage />} />
            <Route path="/my-reservations" element={<RequireAuth roles={['customer']}><MyReservationsPage /></RequireAuth>} />
            <Route path="/service" element={<RequireAuth roles={STAFF}><ServicePage /></RequireAuth>} />
            <Route path="/reservations" element={<RequireAuth roles={STAFF}><ReservationsPage /></RequireAuth>} />
            <Route path="/dashboard" element={<RequireAuth roles={STAFF}><DashboardPage /></RequireAuth>} />
            <Route path="/tables" element={<RequireAuth roles={['admin']}><TablesPage /></RequireAuth>} />
            <Route path="/users" element={<RequireAuth roles={['admin']}><UsersPage /></RequireAuth>} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <Toaster />
      </TooltipProvider>
    </AuthProvider>
  )
}
