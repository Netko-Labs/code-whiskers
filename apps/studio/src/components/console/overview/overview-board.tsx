import { TopbarActions } from '../console-topbar'
import { useScopeReach } from '../shared/console-scope'
import { NoProjectInScope } from '../shared/scope-empty'
import { SetupChip } from '../shared/setup-checklist'
import { isWorkerDown, type OverviewBoardProps, useOverview } from './lib'
import { OverviewActivity } from './overview-activity'
import { OverviewHero } from './overview-hero'
import { OverviewQueue } from './overview-queue'
import { OverviewSetup } from './overview-setup'
import { OverviewTimeline } from './overview-timeline'

/** Until the first review or error arrives there is nothing to chart: the setup steps lead. */
export function OverviewBoard({ range }: OverviewBoardProps) {
  const { isFresh, signals, data, timeline, feed } = useOverview(range)
  const { scope, reach } = useScopeReach()

  if (isFresh) return <OverviewSetup />
  // A repository without a project still has its reviews; a project that is gone has nothing.
  if (reach === 'none' && !scope.repository) return <NoProjectInScope scope={scope} />
  // Nothing under the headline would load for someone GitHub does not let in.
  if (signals.gaps.isRefused) return <OverviewHero signals={signals} />
  // The hero says it once, and its retry asks for everything below it.
  const isWorkerSilent = isWorkerDown(signals.gaps)

  return (
    <>
      <TopbarActions>
        <SetupChip />
      </TopbarActions>
      <OverviewHero signals={signals} />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-10 empty:hidden">
          <OverviewQueue signals={signals} />
          {/* The queue's length decides where the evidence starts, so it waits for the count. */}
          {!signals.isLoading && !isWorkerSilent && (
            <OverviewTimeline range={range} data={data} timeline={timeline} signals={signals} />
          )}
        </div>
        {!signals.isLoading && <OverviewActivity feed={feed} isWorkerSilent={isWorkerSilent} />}
      </div>
    </>
  )
}
