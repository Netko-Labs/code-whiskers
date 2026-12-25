import { cn } from '@code-whiskers/ui/lib/utils'
import { RAIL_COLUMNS } from '@/components/shared/page'
import { TopbarActions } from '../console-topbar'
import { useConsoleScope, useIsScopeUnknown } from '../shared/console-scope'
import { ScopeNotFound } from '../shared/scope-empty'
import { SetupChip } from '../shared/setup-checklist'
import { isBlank, isWorkerDown, type OverviewBoardProps, useOverview } from './lib'
import { OverviewActivity } from './overview-activity'
import { OverviewHero } from './overview-hero'
import { OverviewQueue } from './overview-queue'
import { OverviewSetup } from './overview-setup'
import { OverviewTimeline } from './overview-timeline'

/** Until the first review or error arrives there is nothing to chart: the setup steps lead. */
export function OverviewBoard({ range }: OverviewBoardProps) {
  const { isFresh, signals, data, timeline, feed } = useOverview(range)
  const scope = useConsoleScope()
  const isUnknown = useIsScopeUnknown()

  if (isFresh) return <OverviewSetup />
  if (scope.isGone || (isUnknown && isBlank({ signals, feed }))) {
    return <ScopeNotFound isPageTitle scope={scope} />
  }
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
      <div className={RAIL_COLUMNS}>
        <div className="flex min-w-0 flex-col gap-10 empty:hidden">
          <OverviewQueue signals={signals} />
          {/* The queue's length decides where what is under it starts, so that waits for the count. */}
          {!signals.isLoading && !isWorkerSilent && (
            <OverviewTimeline range={range} data={data} timeline={timeline} signals={signals} />
          )}
        </div>
        <OverviewActivity
          feed={feed}
          isWorkerSilent={isWorkerSilent}
          className={cn(signals.isLoading && '@max-5xl:hidden')}
        />
      </div>
    </>
  )
}
