import type { UsageDay, WhiskersInstance } from '@/integrations/whiskers'
import type { ChartCursor } from '../../../../shared/chart-cursor'

export type UsageKind = 'reviews' | 'events' | 'logs' | 'spans'

export type UsageLaneSpec = {
  kind: UsageKind
  /** What one of them is called. */
  noun: string
}

export type UsageLane = {
  kind: UsageKind
  label: string
  /** Null when no day of the window was counted. */
  total: number | null
  peak: number
  /** What the worker knows beside the total. */
  fact: string | null
}

/** What the worker's own report adds beside a total. */
export type LaneEvidence = Pick<
  WhiskersInstance,
  'errorEventRetentionDays' | 'telemetryRetentionDays' | 'activity'
>

export type UsageTick = {
  index: number
  label: string
}

export type InstanceUsage = {
  days: UsageDay[]
  lanes: UsageLane[]
  worker: WhiskersInstance | undefined
  isLoading: boolean
  isError: boolean
  retry: () => void
}

export type UsageChartProps = Pick<InstanceUsage, 'days' | 'lanes'>

export type UsageLaneProps = Pick<ChartCursor, 'active' | 'move'> & {
  lane: UsageLane
  days: UsageDay[]
}

export type UsageAxisProps = Omit<UsageLaneProps, 'lane'>

export type UsageTooltipProps = {
  day: UsageDay
  isToday: boolean
  /** Where its column is centred, 0 to 1 across the chart. */
  position: number
}

export type ReviewFactsProps = {
  worker: WhiskersInstance
}

export type ReviewerWeek = NonNullable<WhiskersInstance['reviewer']>

export type ReviewFact = {
  value: string
  label: string
}

export type ReviewReport = {
  /** What one review took. A measure nobody reported is left out, never shown as zero. */
  facts: ReviewFact[]
  /** What they were measured on, and what the week cost. */
  basis: string
}
