import { Armchair } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Brand({ className, subtitle = true }: { className?: string; subtitle?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Armchair className="size-4" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block text-base font-semibold tracking-tight">DineSync</span>
        {subtitle && <span className="block text-xs opacity-70">Saffron &amp; Sage · Baner</span>}
      </span>
    </div>
  )
}
