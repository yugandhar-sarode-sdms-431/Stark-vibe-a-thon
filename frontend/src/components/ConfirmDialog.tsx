import { useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface ConfirmRequest {
  title: string
  description: ReactNode
  confirmLabel: string
  destructive?: boolean
  action: () => Promise<boolean>
}

export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const last = useRef(request)
  if (request) last.current = request
  const view = request ?? last.current

  const confirm = async () => {
    if (!request) return
    setBusy(true)
    const ok = await request.action()
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{view?.title}</DialogTitle>
          <DialogDescription>{view?.description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Go back
          </Button>
          <Button variant={view?.destructive ? 'destructive' : 'default'} loading={busy} onClick={confirm}>
            {view?.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
