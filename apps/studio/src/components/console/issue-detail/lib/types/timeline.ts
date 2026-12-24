import type { ReactNode } from 'react'
import type { Tone } from '@/components/shared/status'
import type { IssuePeriod, WhiskersIssue, WhiskersIssueDetail } from '@/integrations/whiskers'
import type { RingSpec } from '../../../shared/ring-state'

export type IssueMoment = {
  at: Date
  /** Lower case, to follow a time: `came back`. */
  what: string
  ring: RingSpec
}

export type MomentKind = Omit<IssueMoment, 'at'>

export type IssueBucket = {
  at: Date
  events: number
  /** The issue began here, or came back here. */
  isTrouble: boolean
  /** Releases the issue was first seen in here, oldest first. */
  releases: string[]
  moments: IssueMoment[]
}

export type IssueTimeline = {
  buckets: IssueBucket[]
  /** Within the period; the issue's own count is of all time. */
  events: number
  releases: number
  peak: number
  /** What a colored bar means here; null when none is. */
  trouble: string | null
  tone: Tone
}

/** Where a release's name fits beside its mark, and how many columns it may take. */
export type MarkLabel = {
  side: 'left' | 'right'
  columns: number
}

export type AxisTick = {
  index: number
  label: string
}

/** What every lane and the axis share, so a column is the same moment in all of them. */
export type TimelineColumns = {
  length: number
  ticks: AxisTick[]
  active: number | null
  onActive: (index: number | null) => void
}

export type IssueTimelineProps = {
  issue: WhiskersIssue
  detail: WhiskersIssueDetail | undefined
  period: IssuePeriod
  onPeriod: (period: IssuePeriod) => void
  isFailed: boolean
  onRetry: () => void
}

export type TimelineLanesProps = {
  issue: WhiskersIssue
  detail: WhiskersIssueDetail
  /** The period asked for; what is drawn follows the detail. */
  period: IssuePeriod
}

export type PeriodPickerProps = {
  period: IssuePeriod
  onPeriod: (period: IssuePeriod) => void
}

export type LaneFrameProps = {
  isTall?: boolean
  label: ReactNode
  children: ReactNode
}

export type TimelineLaneProps = {
  value: number
  label: string
  notes?: string[]
  isTall?: boolean
  columns: TimelineColumns
  children: ReactNode
}

export type TimelineMarksProps = {
  buckets: IssueBucket[]
}

export type TimelineBarsProps = {
  buckets: IssueBucket[]
  peak: number
  trouble: string | null
  tone: Tone
}

export type TimelineAxisProps = {
  buckets: IssueBucket[]
  period: IssuePeriod
  columns: TimelineColumns
}

export type TimelineReadoutProps = {
  bucket: IssueBucket
  tone: Tone
  period: IssuePeriod
  /** 0 at the left edge of the columns, 1 at the right. */
  position: number
}
