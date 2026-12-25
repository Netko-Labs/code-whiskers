import { cn } from '@code-whiskers/ui/lib/utils'
import { Fragment } from 'react'
import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import { ErrorState, LoadNote } from '@/components/shared/empty-state'
import type { WhiskersPullRequest } from '@/integrations/whiskers'
import { useMinute } from '@/shared/format-date'
import { repositoryLabels } from '../shared/repository-scope'
import { slugOf } from '../shared/review-model'
import type { PullRequestsPartProps } from './lib'
import { PullRequestRow } from './pull-request-row'
import { PullRequestsEmpty } from './pull-requests-empty'
import { PullRequestsFooter } from './pull-requests-footer'
import { PullRequestsSkeleton } from './pull-requests-skeleton'

export function PullRequestsBody({ search, update, list }: PullRequestsPartProps) {
  useMinute()
  if (list.view === 'loading') return <PullRequestsSkeleton />
  if (list.view === 'failed') {
    return <ErrorState title="Pull requests did not load" onRetry={list.retry} />
  }
  if (list.view !== 'rows') {
    return <PullRequestsEmpty search={search} update={update} list={list} />
  }

  const nameOf = repositoryLabels(list.scope, list.rows.map(slugOf))
  const row = (pull: WhiskersPullRequest) => (
    <PullRequestRow
      key={pull.id}
      pull={pull}
      repository={nameOf(slugOf(pull))}
      isPaused={list.pausedSlugs.has(slugOf(pull).toLowerCase())}
      arrival={list.arrivals.get(pull.id)}
    />
  )

  return (
    <>
      {list.isRefreshFailed && (
        <LoadNote isStrip onRetry={list.retry}>
          These pull requests may be out of date: the last refresh did not go through.
        </LoadNote>
      )}
      <DataList
        label="Pull requests"
        className={cn('transition-opacity duration-base', list.isStale && 'opacity-60')}
      >
        {list.groups
          ? list.groups.map(({ key, label, count, rows }) => (
              <Fragment key={key}>
                <DataGroupHeader
                  label={label}
                  count={count}
                  className="@max-2xl/list:static sticky top-[45px] z-[1]"
                />
                {rows.map(row)}
              </Fragment>
            ))
          : list.rows.map(row)}
      </DataList>
      <PullRequestsFooter list={list} />
    </>
  )
}
