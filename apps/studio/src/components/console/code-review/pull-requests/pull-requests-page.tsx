import { Page } from '@/components/shared/page'
import { ScopeOnlyToolbar } from '../../shared/scope-gate'
import { type PullRequestsPageProps, usePullRequestList, usePullRequestSearch } from './lib'
import { PullRequestsBody } from './pull-requests-body'
import { PullRequestsToolbar } from './pull-requests-toolbar'

/** Which pull requests need somebody, and which take care of themselves. */
export function PullRequestsPage({ search }: PullRequestsPageProps) {
  const list = usePullRequestList(search)
  const update = usePullRequestSearch()
  const hasNothingToFilter = ['unused', 'no-repository', 'empty-scope'].includes(list.view)

  return (
    <Page>
      {hasNothingToFilter ? (
        <ScopeOnlyToolbar />
      ) : (
        <PullRequestsToolbar search={search} update={update} list={list} />
      )}
      <PullRequestsBody search={search} update={update} list={list} />
    </Page>
  )
}
