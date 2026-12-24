import { countOf, formatInteger, nounFor } from '@/components/shared/stats'
import { useChartCursor } from '../../shared/chart-cursor'
import { axisTicksOf, issueTimelineOf, periodOf, type TimelineLanesProps } from '../lib'
import { TimelineAxis } from './timeline-axis'
import { TimelineBars } from './timeline-bars'
import { TimelineLane } from './timeline-lane'
import { TimelineMarks } from './timeline-marks'
import { TimelineReadout } from './timeline-readout'

/** Events over releases on shared columns. While another period loads, the old one stays, faded. */
export function TimelineLanes({ issue, detail, period }: TimelineLanesProps) {
  const { active, move, frame } = useChartCursor()
  const shown = periodOf(detail.histogram)
  const { buckets, events, releases, peak, trouble, tone } = issueTimelineOf(detail, shown)
  const columns = {
    length: buckets.length,
    ticks: axisTicksOf(buckets, shown),
    active,
    onActive: move,
  }
  const bucket = active === null ? undefined : buckets[active]
  const eventNotes = [
    events < issue.eventCount && `${formatInteger(issue.eventCount)} in all`,
    issue.userCount > 0 && countOf(issue.userCount, 'user'),
  ]

  return (
    <div
      {...frame}
      data-stale={shown !== period || undefined}
      className="relative flex flex-col transition-opacity duration-fast [--lane-label:0px] data-stale:opacity-50 @2xl:[--lane-label:132px]"
    >
      <TimelineLane
        columns={columns}
        isTall
        value={events}
        label={nounFor(events, 'event')}
        notes={eventNotes.filter((note) => note !== false)}
      >
        <TimelineBars buckets={buckets} peak={peak} trouble={trouble} tone={tone} />
      </TimelineLane>
      <TimelineLane columns={columns} value={releases} label={nounFor(releases, 'release')}>
        <TimelineMarks buckets={buckets} />
      </TimelineLane>
      <TimelineAxis buckets={buckets} period={shown} columns={columns} />
      {bucket && active !== null && (
        <TimelineReadout
          bucket={bucket}
          tone={tone}
          period={shown}
          position={(active + 0.5) / buckets.length}
        />
      )}
    </div>
  )
}
