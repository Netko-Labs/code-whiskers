import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { AlertListSkeleton } from '../shared/alert-list-skeleton'
import { AlertsToolbar } from '../shared/alerts-toolbar'
import { FiringRow } from '../shared/firing-list'
import { ActivityEmpty } from './activity-empty'
import { ActivityFilters } from './activity-filters'
import { type ActivityListProps, type ActivityPageProps, reachText, useActivity } from './lib'

export function ActivityPage({ search }: ActivityPageProps) {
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
  if (model.isLoading) {
    return (
      <>
        <DataGroupHeader label={<Skeleton className="h-3 w-12" />} />
        <AlertListSkeleton rows={8} />
      </>
    )
  }
  if (model.isError) return <ErrorState onRetry={model.retry} />
  if (model.bands.length === 0 && !isFiltered) return <ActivityEmpty hasRules={model.hasRules} />
  if (model.bands.length === 0) {
    return (
      <EmptyState
        size="inline"
        expression="sleeping"
        title="No matches"
        description="No alert fits these filters."
        action={
          <Link
            to="/console/alerts/activity"
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Show all activity
          </Link>
        }
      />
    )
  }

  return (
    <>
      <DataList label="Alert activity" isDivided>
        {model.bands.map((band) => (
          <Fragment key={band.label}>
            <DataGroupHeader label={band.label} count={band.firings.length} />
            {band.firings.map((firing) => (
              <FiringRow key={firing.id} firing={firing} isRuleShown={model.ruleName === null} />
            ))}
          </Fragment>
        ))}
      </DataList>
      <p className="m-0 px-gutter py-4 text-2xs text-faint">
        {reachText(model.total, model.ruleName !== null)}
      </p>
    </>
  )
}
