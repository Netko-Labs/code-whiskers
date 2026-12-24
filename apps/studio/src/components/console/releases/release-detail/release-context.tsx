import { cn } from '@code-whiskers/ui/lib/utils'
import { RAIL_STICKY } from '@/components/shared/page'
import type { ReleaseSectionProps } from './lib'
import { ReleaseEvents } from './release-events'
import { ReleaseOrigin } from './release-origin'

/** Everything about it that is not a list. */
export function ReleaseContext({ detail }: ReleaseSectionProps) {
  return (
    <aside
      aria-label="Around this release"
      className={cn(
        RAIL_STICKY,
        'grid min-w-0 content-start gap-x-12 gap-y-8 @2xl:grid-cols-2 @5xl:grid-cols-1',
      )}
    >
      <ReleaseEvents detail={detail} />
      <ReleaseOrigin detail={detail} />
    </aside>
  )
}
