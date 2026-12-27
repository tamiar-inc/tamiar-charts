import { Link } from '@tanstack/react-router'
import { MenuIcon } from 'lucide-react'
import { useState } from 'react'

import { Search } from '@/components/docs/search'
import { Sidebar } from '@/components/docs/sidebar'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import {
  Sheet,
  SheetHeader,
  SheetPanel,
  SheetPopup,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import type { NavSection } from '@/lib/nav'
import { repoUrl } from '@/lib/site'

import { GitHubIcon } from './github-icon'
import { Logo } from './logo'
import { ThemeToggle } from './theme'

function MobileMenu({ nav }: { nav: readonly NavSection[] }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu" />}
      >
        <MenuIcon />
      </SheetTrigger>
      <SheetPopup
        side="left"
        className="motion-reduce:transition-opacity"
        closeProps={{ 'aria-label': 'Close menu' }}
      >
        <SheetHeader>
          <SheetTitle>
            <Link to="/" onClick={close}>
              <Logo />
            </Link>
          </SheetTitle>
        </SheetHeader>
        <SheetPanel>
          <Sidebar nav={nav} onNavigate={close} />
        </SheetPanel>
      </SheetPopup>
    </Sheet>
  )
}

export function Header({ nav }: { nav: readonly NavSection[] }) {
  return (
    <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-screen-2xl items-center gap-2 px-4 sm:px-6">
        <MobileMenu nav={nav} />
        <Link to="/" className="me-4 flex rounded-md" aria-label="Home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="max-lg:hidden">
          <Link
            to="/docs/$"
            params={{ _splat: '' }}
            className="text-muted-foreground hover:text-foreground data-[status=active]:text-foreground rounded-md px-2.5 py-1.5 text-sm transition-colors"
          >
            Docs
          </Link>
        </nav>
        <div className="ms-auto flex items-center gap-1.5">
          <Search />
          <ThemeToggle />
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          >
            <GitHubIcon className="size-4" />
          </a>
        </div>
      </div>
    </header>
  )
}
