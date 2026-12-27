import { Link } from '@tanstack/react-router'

import { Button } from '@/components/ui/button'

import { Mark } from './logo'

export function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <Mark className="size-10 opacity-40" />
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">The address may be wrong, or the page has moved.</p>
      <div className="flex gap-2">
        <Button render={<Link to="/" />}>Home</Button>
        <Button variant="outline" render={<Link to="/docs/$" params={{ _splat: '' }} />}>
          Docs
        </Button>
      </div>
    </main>
  )
}
