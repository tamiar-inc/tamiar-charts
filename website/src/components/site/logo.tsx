import { cn } from 'cn'

/** The mark, as in public/favicon.svg. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={cn('size-5', className)} viewBox="0 0 32 32">
      <path fill="currentColor" d="M4 18h6v10H4zM13 11h6v17h-6z" />
      <rect x="22" y="4" width="6" height="24" className="fill-brand" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
      <Mark />
      Tamiar Charts
    </span>
  )
}
