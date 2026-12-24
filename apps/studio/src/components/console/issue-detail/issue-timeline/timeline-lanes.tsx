import { useState } from 'react'
import { plural } from '../../shared/issue-lifecycle'
import { axisTicksOf, issueTimelineOf, periodOf, type TimelineLanesProps } from '../lib'
import { TimelineAxis } from './timeline-axis'
import { TimelineBars } from './timeline-bars'
import { TimelineLane } from './timeline-lane'
import { TimelineMarks } from './timeline-marks'
import { TimelineReadout } from './timeline-readout'

/** Events over releases on shared columns. While another period loads, the old one stays, faded. */
export function TimelineLanes({ issue, detail, period }: TimelineLanesProps) {
  const [active, setActive] = useState<number | null>(null)
  const shown = periodOf(detail.histogram)
  const { buckets, events, releases, peak, trouble, tone } = issueTimelineOf(detail, shown)
  const columns = {
    length: buckets.length,
    ticks: axisTicksOf(buckets, shown),
    active,
    onActive: setActive,
  }
  const bucket = active === null ? undefined : buckets[active]
  const eventNotes = [
    events < issue.eventCount && `${issue.eventCount.toLocaleString()} in all`,
    issue.userCount > 0 && plural(issue.userCount, 'user'),
  ]

  return (
    <div
      data-stale={shown !== period || undefined}
      onPointerLeave={() => setActive(null)}
      className="relative flex flex-col transition-opacity duration-fast [--lane-label:0px] data-stale:opacity-50 @2xl:[--lane-label:132px]"
    >
      <TimelineLane
        columns={columns}
        isTall
        value={events}
        label={events === 1 ? 'event' : 'events'}
        notes={eventNotes.filter((note) => note !== false)}
      >
        <TimelineBars buckets={buckets} peak={peak} trouble={trouble} tone={tone} />
      </TimelineLane>
      <TimelineLane
        columns={columns}
        value={releases}
        label={releases === 1 ? 'release' : 'releases'}
      >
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
