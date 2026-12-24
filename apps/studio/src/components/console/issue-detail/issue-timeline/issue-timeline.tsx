import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { type IssueTimelineProps, PERIOD_NAMES } from '../lib'
import { PeriodPicker } from './period-picker'
import { TimelineLanes } from './timeline-lanes'
import { TimelineSkeleton } from './timeline-skeleton'

/** The issue's life on one clock: how loud it is, and which releases it was first seen in. */
export function IssueTimeline({
  issue,
  detail,
  period,
  onPeriod,
  isFailed,
  onRetry,
}: IssueTimelineProps) {
  return (
    <Section
      title={`Over ${PERIOD_NAMES[period]}`}
      actions={<PeriodPicker period={period} onPeriod={onPeriod} />}
    >
      {detail && <TimelineLanes issue={issue} detail={detail} period={period} />}
      {!detail && isFailed && <LoadNote onRetry={onRetry}>The counts did not load.</LoadNote>}
      {!detail && !isFailed && <TimelineSkeleton />}
    </Section>
  )
}
