import { MapPinOff } from 'lucide-react'
import { Link } from 'react-router'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 p-6 text-center">
      <Brand />
      <div className="max-w-sm space-y-3">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent text-primary">
          <MapPinOff className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">This table doesn&apos;t exist</h1>
        <p className="text-sm text-muted-foreground">The page you asked for isn&apos;t here. It may have moved, or the link has a typo.</p>
      </div>
      <Button asChild size="lg">
        <Link to="/">Take me home</Link>
      </Button>
    </main>
  )
}
