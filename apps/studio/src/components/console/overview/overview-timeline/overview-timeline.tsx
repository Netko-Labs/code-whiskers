import { cn } from '@code-whiskers/ui/lib/utils'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import {
  axisTicksOf,
  lanesOf,
  type OverviewTimelineProps,
  rangeTitle,
  useTimelineCursor,
} from '../lib'
import { OverviewRangePicker } from './overview-range-picker'
import { TimelineAxis } from './timeline-axis'
import { TimelineLane } from './timeline-lane'
import { TimelineSkeleton } from './timeline-skeleton'
import { TimelineTooltip } from './timeline-tooltip'

/**
 * The 360 on one clock: errors, deploys, reviews and alerts share the columns, so a spike sits
 * right above the deploy that caused it. Color marks only what still needs someone.
 */
export function OverviewTimeline({ range, data, timeline, signals }: OverviewTimelineProps) {
  const cursor = useTimelineCursor()
  const { buckets, stepMs } = timeline
  const ticks = axisTicksOf(buckets, stepMs)
  const active = cursor.active === null ? undefined : buckets[cursor.active]

  return (
    <Section title={rangeTitle(range)} actions={<OverviewRangePicker />}>
      {data.isMissing ? (
        <LoadNote onRetry={data.retry}>The timeline did not load.</LoadNote>
      ) : (
        <div
          ref={cursor.timelineRef}
          aria-busy={data.isLoading || data.isBehind}
          className={cn(
            'relative flex flex-col transition-opacity [--lane-label:0px] md:[--lane-label:168px]',
            data.isBehind && 'opacity-50',
          )}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') cursor.move(null)
          }}
        >
          {data.isLoading ? (
            <TimelineSkeleton />
          ) : (
            <>
              {lanesOf(data.overview, timeline, signals).map((lane) => (
                <TimelineLane
                  key={lane.key}
                  lane={lane}
                  timeline={timeline}
                  ticks={ticks}
                  cursor={cursor}
                />
              ))}
              <TimelineAxis timeline={timeline} ticks={ticks} cursor={cursor} />
              {active && cursor.active !== null && (
                <TimelineTooltip
                  bucket={active}
                  stepMs={stepMs}
                  position={(cursor.active + 0.5) / buckets.length}
                />
              )}
            </>
          )}
        </div>
      )}
    </Section>
  )
}
