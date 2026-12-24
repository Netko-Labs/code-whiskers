import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { DataListSkeleton } from '@/components/shared/data-list'

/** The shell's own geometry with nothing in it, for the moment before the console is decided. */
export function ConsoleFrame() {
  return (
    <div
      aria-busy="true"
      className="flex h-dvh overflow-hidden bg-canvas font-sans text-foreground max-md:flex-col"
    >
      <span role="status" className="sr-only">
        Opening the console
      </span>
      <div
        aria-hidden
        className="flex w-sidebar shrink-0 flex-col gap-3 px-3.5 pt-4 max-lg:w-rail max-md:hidden"
      >
        {Array.from({ length: 9 }, (_, index) => (
          <Skeleton key={index} className="h-4 w-full max-w-36" />
        ))}
      </div>
      <div aria-hidden className="flex min-h-0 min-w-0 flex-1 flex-col py-2 pr-2 max-md:p-0">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-panel max-md:rounded-none max-md:border-0 max-md:shadow-none">
          <div className="flex h-topbar shrink-0 items-center border-border border-b px-gutter">
            <Skeleton className="h-4 w-32" />
          </div>
          <DataListSkeleton rows={10} className="py-2" />
        </div>
      </div>
    </div>
  )
}
