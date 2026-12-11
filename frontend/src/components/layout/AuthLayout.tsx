import { LayoutGrid, ShieldCheck, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Brand } from '@/components/Brand'

const VALUE_PROPS = [
  { icon: ShieldCheck, title: 'No double bookings', text: 'Every booking and seat change is checked against live table windows in one transaction.' },
  { icon: LayoutGrid, title: 'The live floor at a glance', text: 'Hosts see who is seated, who is late and which tables are reserved next.' },
  { icon: Timer, title: 'Walk-ins never forgotten', text: 'A real waitlist with wait times, seated at a table that fits as soon as one frees up.' },
]

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-primary/25 via-transparent to-transparent" aria-hidden="true" />
        <div className="relative text-white">
          <Brand />
        </div>
        <div className="relative max-w-lg space-y-8">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight text-white">Bookings, tables and guests, always in sync.</h1>
            <p className="text-sm leading-relaxed text-sidebar-foreground/80">
              Double bookings, paper registers and guessed wait times cost restaurants covers every night. DineSync keeps reservations,
              walk-ins and the live floor in one calm place.
            </p>
          </div>
          <ul className="space-y-5">
            {VALUE_PROPS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{title}</span>
                  <span className="block text-sm text-sidebar-foreground/75">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-sidebar-foreground/60">Saffron &amp; Sage, Baner, Pune is a fictional demo restaurant. All data is synthetic.</p>
      </aside>
      <main className="flex flex-col items-center justify-center gap-8 p-4 py-10 sm:p-8">
        <Brand className="lg:hidden" />
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  )
}
