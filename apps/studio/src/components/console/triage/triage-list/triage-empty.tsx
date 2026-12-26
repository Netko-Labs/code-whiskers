import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState, ErrorState, NoMatches } from '@/components/shared/empty-state'
import { isWorkerSilent, missingSentence } from '../../shared/console-data'
import { useIsScopeUnknown, useMembership } from '../../shared/console-scope'
import { OwnedElsewhere, ScopeNotFound, ShowAllRepositories } from '../../shared/scope-empty'
import {
  BUCKET_NOT_LOADED,
  EMPTY_BUCKET,
  EMPTY_DONE,
  EMPTY_TAB,
  KIND_NOUN,
  ONLY_LOADED,
  type TriageEmptyProps,
  UNDECIDED,
} from '../lib'
import { InboxZero } from './inbox-zero'

/** Why there are no rows: not known, not what was asked for, not in this scope, or nothing waits. */
export function TriageEmpty({ model, onClear }: TriageEmptyProps) {
  const { bucket, scope, filter, words, isDone, isFresh, gaps, beyond, counts, notes, retry } =
    model

  const isUnknown = useIsScopeUnknown()
  const { foreignOwner, isFailed } = useMembership(scope)

  if (scope.isGone) return <ScopeNotFound scope={scope} />
  if (isWorkerSilent(gaps.missing)) {
    return <ErrorState title={BUCKET_NOT_LOADED[bucket]} onRetry={retry} />
  }
  if (gaps.missing.length > 0) {
    return (
      <ErrorState
        title={missingSentence(gaps.missing)}
        description={gaps.missing.includes('decisions') ? UNDECIDED : undefined}
        onRetry={retry}
      />
    )
  }
  if (filter === 'alerts' && foreignOwner !== null) {
    if (isUnknown) return <ScopeNotFound scope={scope} />
    if (foreignOwner) return <OwnedElsewhere subject="Alerts" owner={foreignOwner} scope={scope} />
    return isFailed ? <ErrorState title="Your organizations did not load" onRetry={retry} /> : null
  }
  if (words) {
    return (
      <NoMatches
        noun={filter ? KIND_NOUN[filter] : 'item'}
        query={words}
        isFiltered={!!filter}
        description={beyond.hasMore ? ONLY_LOADED : undefined}
        onClear={onClear}
      />
    )
  }
  if (beyond.hasMore) return <ErrorState title="Issues did not load" onRetry={beyond.read} />
  if (isUnknown) return <ScopeNotFound scope={scope} />

  const everything = (
    <Button size="sm" variant="outline" onClick={onClear}>
      Show everything
    </Button>
  )
  if (filter) {
    return (
      <EmptyState
        size="inline"
        expression="sleeping"
        title={`No ${KIND_NOUN[filter]} ${isDone ? 'done in the last 7 days' : EMPTY_TAB[bucket]}`}
        description={notes.join(' ')}
        action={everything}
      />
    )
  }
  if (bucket === 'inbox' && !isDone && !counts.isFloor) {
    return <InboxZero scope={scope} isFresh={isFresh} />
  }

  const { title, description } = isDone ? EMPTY_DONE : EMPTY_BUCKET[bucket]
  const said = counts.isFloor && !isDone ? `Nothing recent ${EMPTY_TAB[bucket]}` : title
  return (
    <EmptyState
      expression={counts.isFloor ? 'idle' : 'sleeping'}
      title={scope.value ? `${said} in ${scope.label}` : said}
      description={(counts.isFloor ? notes : [description, ...notes]).join(' ')}
      action={scope.value && <ShowAllRepositories />}
    />
  )
}
