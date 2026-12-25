import { Button } from '@code-whiskers/ui/components/button'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { NoMatches } from '@/components/shared/empty-state'
import { countOf } from '@/components/shared/stats'
import { whiskersIssueTotalQuery } from '@/integrations/whiskers'
import { type IssueListEmptyProps, isIssueSearchFiltered, issueNoun, NO_ISSUE_FILTERS } from './lib'

/** Filtered to nothing. When the same filters do find something in another status, it says so. */
export function IssueNoMatches({ kind, search, update, list }: IssueListEmptyProps) {
  const navigate = useNavigate()
  const { data: elsewhere = 0 } = useQuery({
    ...whiskersIssueTotalQuery({ ...list.params, status: 'all', isRegressed: undefined }),
    enabled: kind === 'regressions' || list.params.status !== 'all',
    retry: false,
  })

  const showAll = () =>
    kind === 'issues'
      ? update({ status: 'all' })
      : void navigate({ to: '/console/issues', search: { ...search, status: 'all' } })
  const { q, ...filters } = search

  return (
    <NoMatches
      noun={issueNoun(kind, list.params.status)}
      query={q}
      isFiltered={isIssueSearchFiltered(filters)}
      description={
        elsewhere > 0
          ? `Nothing here, but ${countOf(elsewhere, 'issue')} in another status ${elsewhere === 1 ? 'matches' : 'match'}.`
          : undefined
      }
      onClear={() => update(NO_ISSUE_FILTERS)}
      action={
        elsewhere > 0 && (
          <Button size="sm" onClick={showAll}>
            Look in every status
          </Button>
        )
      }
    />
  )
}
