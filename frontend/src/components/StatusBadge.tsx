import { Badge } from '@/components/ui/badge'
import { statusMeta, type StatusKey } from '@/lib/status'
import { cn } from '@/lib/utils'

export function StatusBadge({ status, label, className }: { status: StatusKey; label?: string; className?: string }) {
  const meta = statusMeta(status)
  const Icon = meta.icon
  return (
    <Badge variant="outline" className={cn('gap-1 font-medium', meta.badge, className)}>
      <Icon aria-hidden="true" />
      {label ?? meta.label}
    </Badge>
  )
}
