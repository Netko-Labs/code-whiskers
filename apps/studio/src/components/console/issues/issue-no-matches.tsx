import { Button } from '@code-whiskers/ui/components/button'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { countOf } from '@/components/shared/stats'
import { whiskersIssueTotalQuery } from '@/integrations/whiskers'
import type { IssueListEmptyProps } from './lib'

const NO_FILTERS = {
  q: undefined,
  environment: undefined,
  release: undefined,
  mine: undefined,
} as const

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
  const clear = (
    <Button size="sm" variant="outline" onClick={() => update(NO_FILTERS)}>
      Clear filters
    </Button>
  )

  return (
    <EmptyState
      expression="sleeping"
      title="No matches"
      description={
        elsewhere > 0
          ? `Nothing here passes every filter, but ${countOf(elsewhere, 'issue')} in another status ${elsewhere === 1 ? 'does' : 'do'}.`
          : 'No issue passes every filter that is set.'
      }
      action={
        elsewhere > 0 ? (
          <Button size="sm" onClick={showAll}>
            Look in every status
          </Button>
        ) : (
          clear
        )
      }
      secondary={elsewhere > 0 && clear}
    />
  )
}
