import { cn } from '@code-whiskers/ui/lib/utils'
import { countOf } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { FACT_DOT } from '@/shared/facts'
import { itemRing } from '../../shared/ring-state'
import {
  BAR_FILL,
  bucketSpan,
  freshEventsOf,
  type LaneKey,
  openIn,
  type TimelineTooltipProps,
} from '../lib'
import { TooltipItems, TooltipRow } from './tooltip-rows'

const DOT = <span className="size-1.5 rounded-full bg-foreground/55" />
const DIAMOND = <span className="size-1.5 rotate-45 rounded-[1px] bg-foreground" />

const said = (...parts: (string | false)[]) => parts.filter(Boolean).join(FACT_DOT)

/** Everything that happened in one column; it sits beside the pointer and never past the edge. */
export function TimelineTooltip({ bucket, stepMs, position }: TimelineTooltipProps) {
  const isQuiet =
    bucket.events + bucket.reviews + bucket.deploys.length + bucket.firings.length === 0
  const isFresh = freshEventsOf(bucket) > 0
  const stillOpen = (lane: LaneKey) =>
    openIn(bucket, lane).map((item) => ({
      id: item.id,
      text: item.title,
      mark: <StateRing {...itemRing(item)} label={undefined} size="sm" />,
    }))

  return (
    <div
      aria-hidden
      style={{
        left: `calc(var(--lane-label) + (100% - var(--lane-label)) * ${position})`,
        transform: `translateX(${position > 0.5 ? 'calc(-100% - 16px)' : '16px'})`,
      }}
      className="pointer-events-none absolute top-8 z-20 flex w-max max-w-[min(300px,60%)] flex-col gap-1.5 rounded-lg bg-popover px-3 py-2.5 text-2xs text-popover-foreground shadow-overlay max-md:max-w-[52%]"
    >
      <span className="font-mono text-muted-foreground">{bucketSpan(bucket, stepMs)}</span>
      {isQuiet && <span>Nothing happened.</span>}
      {bucket.events > 0 && (
        <TooltipRow
          mark={
            <span
              className={cn('size-2 rounded-[2px]', isFresh ? BAR_FILL.fresh : BAR_FILL.known)}
            />
          }
        >
          {said(
            countOf(bucket.events, 'error'),
            bucket.newIssues > 0 && `${bucket.newIssues} new`,
            bucket.regressions > 0 && `${bucket.regressions} came back`,
          )}
        </TooltipRow>
      )}
      <TooltipItems items={stillOpen('errors')} />
      <TooltipItems
        items={bucket.deploys.map((deploy) => ({
          id: deploy.id,
          mark: DIAMOND,
          text: (
            <>
              <span className="font-mono">{deploy.version}</span> to {deploy.environment}
            </>
          ),
        }))}
      />
      {bucket.reviews > 0 && (
        <TooltipRow mark={DOT}>
          {said(
            countOf(bucket.reviews, 'review'),
            !!bucket.blockingReviews && `${bucket.blockingReviews} blocked`,
            bucket.failedReviews > 0 && `${bucket.failedReviews} failed`,
          )}
        </TooltipRow>
      )}
      <TooltipItems items={stillOpen('reviews')} />
      <TooltipItems
        items={bucket.firings.map((firing) => ({
          id: firing.id,
          text: firing.ruleName,
          mark: DOT,
        }))}
      />
    </div>
  )
}
