/** Placeholder block shaped like the content that is loading. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-xl bg-photo motion-safe:animate-pulse ${className}`} />
}

export function LoadingStatus({ label = 'Cargando…' }: { label?: string }) {
  return (
    <span role="status" className="sr-only">
      {label}
    </span>
  )
}
