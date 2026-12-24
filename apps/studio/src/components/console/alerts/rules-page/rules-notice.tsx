import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { LoadNote } from '@/components/shared/empty-state'
import type { RulesNoticeProps } from './lib'

const STRIP =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-border border-b px-gutter py-2.5 text-ui'

/** Why no rule below can do its job right now, before the list that says they are armed. */
export function RulesNotice({ model }: RulesNoticeProps) {
  return (
    <>
      {model.hasDestination === false && (
        <div className={STRIP}>
          <span className="text-severity-warning-ink">
            No destination yet: these rules reach nobody.
          </span>
          <Link
            to="/console/alerts/destinations"
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Add a destination
          </Link>
        </div>
      )}
      {!model.isWorkerReached && (
        <div className={STRIP}>
          <LoadNote onRetry={model.retryNames}>
            Whiskers did not answer, so these rules may not be checked right now.
          </LoadNote>
        </div>
      )}
    </>
  )
}
