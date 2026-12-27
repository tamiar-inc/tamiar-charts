import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import type { NavSection } from '@/lib/nav'

const itemClass =
  'block rounded-md px-2.5 py-1.5 text-muted-foreground text-sm transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground'

function PageLink({
  slug,
  title,
  onNavigate,
}: {
  slug: string
  title: string
  onNavigate?: () => void
}) {
  return (
    <li>
      <Link
        to="/docs/$"
        params={{ _splat: slug }}
        activeOptions={{ exact: true }}
        className={itemClass}
        onClick={onNavigate}
      >
        {title}
      </Link>
    </li>
  )
}

/** Sections from `sidebar.ts`. */
export function Sidebar({
  nav,
  onNavigate,
  className,
}: {
  nav: readonly NavSection[]
  onNavigate?: () => void
  className?: string
}) {
  return (
    <nav aria-label="Docs" className={cn('flex flex-col gap-6', className)}>
      <ul>
        <PageLink slug="" title="Overview" onNavigate={onNavigate} />
      </ul>
      {nav.map((section) => (
        <div key={section.title}>
          <h2 className="text-muted-foreground px-2.5 pb-1.5 text-xs font-medium tracking-wider uppercase">
            {section.title}
          </h2>
          <ul className="flex flex-col gap-0.5">
            {section.pages.map(({ slug, title }) => (
              <PageLink key={slug} slug={slug} title={title} onNavigate={onNavigate} />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
