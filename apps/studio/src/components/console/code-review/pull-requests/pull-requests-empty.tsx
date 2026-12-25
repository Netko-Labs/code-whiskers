import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState, NoMatches } from '@/components/shared/empty-state'
import { countOf } from '@/components/shared/stats'
import { EmptyInScope } from '../../shared/scope-gate'
import { NothingReviewed } from '../shared/nothing-reviewed'
import { NoRepositoryInScope } from '../shared/repository-scope'
import {
  EMPTY_TAB,
  elsewhere,
  NO_FILTERS,
  PULL_REQUEST_TABS,
  type PullRequestsPartProps,
} from './lib'

/** Why there is no list: nothing was reviewed yet, the scope or a filter has none, or all is done. */
export function PullRequestsEmpty({ search, update, list }: PullRequestsPartProps) {
  if (list.view === 'no-repository') {
    return <NoRepositoryInScope reason="Its pull requests are listed here from then on." />
  }
  if (list.view === 'unused') {
    return (
      <NothingReviewed
        title="No pull requests yet"
        subject="Pull requests"
        setup="Turn reviews on for a repository. Whiskers reads every push to its pull requests, until they are ready to merge."
        waiting="The next pull request opened there is listed here, and Whiskers reads every push to it until it is ready to merge."
      />
    )
  }
  if (list.view === 'empty-scope') {
    return (
      <EmptyInScope
        title={`No pull requests in ${list.scope.label}`}
        description="One is listed as soon as it is opened."
      />
    )
  }

  const [other] = elsewhere(list.counts, list.state)
  const tab = PULL_REQUEST_TABS.find(({ state }) => state === other?.state)
  const look = other && tab && (
    <Button
      size="sm"
      variant={list.view === 'no-matches' ? 'default' : 'outline'}
      onClick={() => update({ state: other.state === 'open' ? undefined : other.state })}
    >
      Look in {tab.label}
    </Button>
  )
  if (list.view === 'no-matches') {
    const isNobody = !!search.mine && !list.viewerLogin
    return (
      <NoMatches
        noun="pull request"
        query={search.q}
        isFiltered={!!search.mine}
        description={
          isNobody
            ? 'Sign in with GitHub to see the pull requests you opened.'
            : other && tab
              ? `Nothing here, but ${countOf(other.count, 'pull request')} under ${tab.label} ${other.count === 1 ? 'matches' : 'match'}.`
              : undefined
        }
        onClear={() => update(NO_FILTERS)}
        action={look}
      />
    )
  }

  const { title, description } = EMPTY_TAB[list.state]
  return (
    <EmptyState
      expression="sleeping"
      title={list.scope.value ? `${title} in ${list.scope.label}` : title}
      description={description}
      action={look}
    />
  )
}
