import { IconGitPullRequest } from '@tabler/icons-react'
import { useState } from 'react'
import { Page, PageHeader } from '@/components/shared/page'
import { LiveStatus } from '../../shared/live-status'
import { ScopeOnlyToolbar } from '../../shared/scope-gate'
import { type PullRequestsPageProps, usePullRequestList } from './lib'
import { PullRequestsBody } from './pull-requests-body'
import { PullRequestsToolbar } from './pull-requests-toolbar'

export function PullRequestsPage({ search }: PullRequestsPageProps) {
  const [query, setQuery] = useState('')
  const state = usePullRequestList(search, query)
  const isFiltered = !!(
    search.repo ||
    search.state ||
    search.verdict ||
    search.mine ||
    query.trim()
  )

  return (
    <Page>
      <PageHeader
        icon={<IconGitPullRequest stroke={1.75} />}
        title="Pull requests"
        titleAs="h2"
        description={
          state.total === 0 ? 'Whiskers reviews every push to a watched repository' : undefined
        }
        meta={
          state.total > 0 && (
            <>
              <span className="animate-enter">
                <span className="font-medium font-mono text-foreground tabular-nums">
                  {state.reviewed}
                  {state.isTruncated && '+'}
                </span>{' '}
                reviewed
              </span>
              <span className="text-faint">·</span>
              <span className="animate-enter">
                <span className="font-medium font-mono text-foreground tabular-nums">
                  {state.blocked}
                </span>{' '}
                with blockers
              </span>
              {state.running > 0 && (
                <>
                  <span className="text-faint">·</span>
                  <span className="animate-enter">
                    <span className="font-medium font-mono text-foreground tabular-nums">
                      {state.running}
                    </span>{' '}
                    reviewing now
                  </span>
                </>
              )}
              <LiveStatus label="Updates live" />
            </>
          )
        }
      />
      {state.total > 0 ? (
        <PullRequestsToolbar search={search} query={query} onQuery={setQuery} state={state} />
      ) : (
        <ScopeOnlyToolbar />
      )}
      <PullRequestsBody state={state} isFiltered={isFiltered} />
    </Page>
  )
}
