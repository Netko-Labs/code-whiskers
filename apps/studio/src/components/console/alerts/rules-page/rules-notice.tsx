import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { LoadNote } from '@/components/shared/empty-state'
import { OutageSentence } from '../../shared/outage'
import type { RulesNoticeProps } from './lib'

/** Why no rule below can do its job right now, before the list that says they are armed. */
export function RulesNotice({ model }: RulesNoticeProps) {
  return (
    <>
      {model.hasDestination === false && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-border border-b px-gutter py-2.5 text-ui">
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
      {model.isWorkerReached ? (
        model.isOwnerReadFailed && (
          <LoadNote isStrip onRetry={model.retry}>
            Your organizations did not load.
          </LoadNote>
        )
      ) : (
        <LoadNote isStrip onRetry={model.retry}>
          <OutageSentence so="these rules may not be checked right now." />
        </LoadNote>
      )}
    </>
  )
}
