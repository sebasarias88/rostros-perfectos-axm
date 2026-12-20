import { LoadingStatus, Skeleton } from '#/components/Skeleton'

/** Route-level pending state for panel pages. */
export function PanelSkeleton() {
  return (
    <div aria-busy="true">
      <LoadingStatus />
      <Skeleton className="h-10 w-64" />
      <Skeleton className="mt-3 h-5 w-80" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-[22px]" />
        ))}
      </div>
      <div className="mt-6 grid gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-[22px]" />
        ))}
      </div>
    </div>
  )
}
