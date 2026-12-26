import { CatExpression } from '@code-whiskers/ui/brand'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { LoadNote, SaysWhy } from '@/components/shared/empty-state'
import { usePrefersReducedMotion } from '@/shared/motion'
import { ScopePicker } from '../scope-picker'
import {
  breakdownOf,
  expressionOf,
  headlineOf,
  isWorkerDown,
  noteOf,
  type OverviewHeroProps,
} from './lib'

/** The answer before the evidence: one sentence, and the mouse's ring closes when it is zero. */
export function OverviewHero({ signals }: OverviewHeroProps) {
  const isReduced = usePrefersReducedMotion()
  const { attention, count, gaps, isLoading, retry } = signals
  const note = noteOf(gaps, new Date(), count)

  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <CatExpression
        expression={isLoading ? 'thinking' : expressionOf(attention, gaps)}
        animated={!isReduced}
        size={84}
        ink="var(--foreground)"
        paper="var(--background)"
        className="shrink-0 max-sm:hidden"
        label=""
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 max-sm:basis-full">
        {isLoading ? (
          <>
            <h1 className="sr-only">Overview</h1>
            <Skeleton className="h-9 w-72 max-w-full" />
            {/* What waits takes two lines on a phone. */}
            <div className="flex flex-col gap-1 py-0.5">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-4 w-40 sm:hidden" />
            </div>
          </>
        ) : (
          <>
            <h1 className="m-0 animate-enter-up text-balance font-semibold text-foreground text-heading">
              {headlineOf(count, gaps)}
            </h1>
            <p className="m-0 animate-enter text-pretty text-muted-foreground text-ui">
              {breakdownOf(attention, gaps, count - attention.length)}
            </p>
            {note && (
              <LoadNote isPending={note.isPending} onRetry={note.isPending ? undefined : retry}>
                {isWorkerDown(gaps) ? <SaysWhy>{note.text}</SaysWhy> : note.text}
              </LoadNote>
            )}
          </>
        )}
      </div>
      {!gaps.isRefused && <ScopePicker className="max-sm:w-full max-sm:max-w-none" />}
    </header>
  )
}
