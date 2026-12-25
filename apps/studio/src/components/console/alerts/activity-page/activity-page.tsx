import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useNavigate } from '@tanstack/react-router'
import { Fragment } from 'react'
import {
  DataGroupHeader,
  DataList,
  DataListFooter,
  DataListSkeleton,
} from '@/components/shared/data-list'
import { ErrorState, NoMatches } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { useMinute } from '@/shared/format-date'
import { AlertsToolbar } from '../shared/alerts-toolbar'
import { FiringRow } from '../shared/firing-list'
import { ActivityEmpty } from './activity-empty'
import { ActivityFilters } from './activity-filters'
import { type ActivityListProps, type ActivityPageProps, reachText, useActivity } from './lib'

export function ActivityPage({ search }: ActivityPageProps) {
  useMinute()
  const model = useActivity(search)
  const isFiltered = Boolean(search.rule || search.missed)
  return (
    <Page>
      <AlertsToolbar tab="activity">
        {(isFiltered || model.missed > 0) && <ActivityFilters model={model} search={search} />}
      </AlertsToolbar>
      <ActivityList model={model} isFiltered={isFiltered} />
    </Page>
  )
}

/** One list so ↑↓ walk across the days; the bands are headers inside it. */
function ActivityList({ model, isFiltered }: ActivityListProps) {
  const navigate = useNavigate()

  if (model.isLoading) {
    return (
      <>
        <DataGroupHeader label={<Skeleton className="h-3 w-12" />} />
        <DataListSkeleton rows={8} density="auto" />
      </>
    )
  }
  if (model.isError) return <ErrorState title="Activity did not load" onRetry={model.retry} />
  if (model.bands.length === 0 && !isFiltered) return <ActivityEmpty hasRules={model.hasRules} />
  if (model.bands.length === 0) {
    return (
      <NoMatches
        noun="alert"
        isFiltered
        onClear={() => void navigate({ to: '/console/alerts/activity', search: {}, replace: true })}
      />
    )
  }

  return (
    <>
      <DataList label="Alert activity">
        {model.bands.map((band) => (
          <Fragment key={band.label}>
            <DataGroupHeader label={band.label} count={band.firings.length} />
            {band.firings.map((firing) => (
              <FiringRow key={firing.id} firing={firing} isRuleShown={model.ruleName === null} />
            ))}
          </Fragment>
        ))}
      </DataList>
      <DataListFooter>{reachText(model.total, model.ruleName !== null)}</DataListFooter>
    </>
  )
}
