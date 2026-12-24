import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { isWorkerSilent, LATEST_ISSUES_ONLY, missingSentence } from '../../shared/console-data'
import {
  EMPTY_BUCKET,
  EMPTY_CUT,
  NO_MATCHES,
  type TriageListEmptyProps,
  UNDECIDED_DESCRIPTION,
  UNREACHABLE_DESCRIPTION,
} from '../lib'

const QUIET_LINK =
  'focus-ring rounded-sm text-muted-foreground text-ui underline-offset-4 hover:text-foreground hover:underline'

export function TriageListEmpty(props: TriageListEmptyProps) {
  const { bucket, isFiltered, missing, isCut, onRetry } = props
  if (missing.length > 0) {
    const undecided = missing.includes('decisions') ? UNDECIDED_DESCRIPTION : undefined
    return (
      <ErrorState
        title={missingSentence(missing)}
        description={isWorkerSilent(missing) ? UNREACHABLE_DESCRIPTION : undecided}
        onRetry={onRetry}
      />
    )
  }
  if (isFiltered) {
    return (
      <EmptyState
        size="inline"
        expression="sleeping"
        title="No matches"
        description={isCut ? `${NO_MATCHES} ${LATEST_ISSUES_ONLY}` : NO_MATCHES}
      />
    )
  }
  const empty = isCut ? EMPTY_CUT : EMPTY_BUCKET[bucket]
  const isInbox = bucket === 'inbox'

  return (
    <EmptyState
      expression={isCut ? 'idle' : 'sleeping'}
      title={empty.title}
      description={empty.description}
      action={
        isInbox && (
          <Link to="/console/overview" className={buttonVariants({ size: 'sm' })}>
            Open the overview
          </Link>
        )
      }
      secondary={
        isInbox && (
          <Link to="/console/$section" params={{ section: 'issues' }} className={QUIET_LINK}>
            Browse every issue
          </Link>
        )
      }
    />
  )
}
