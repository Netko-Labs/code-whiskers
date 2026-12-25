import type { AlertPreview } from '@/integrations/alerts-api'
import type { RuleShape } from '../../../shared/rule-copy'
import type { PreviewState } from '../../lib'

export type WeekHistory = NonNullable<AlertPreview['history']>
export type WeekBucket = WeekHistory['buckets'][number]
export type RecentMatch = NonNullable<AlertPreview['recent']>[number]
/** `isCapped`: the worker stopped counting there. */
export type PreviewCount = Pick<AlertPreview, 'count' | 'isCapped'>

/** What the words around the numbers depend on. */
export type PreviewedRule = Pick<
  RuleShape,
  'triggers' | 'windowMinutes' | 'projectIds' | 'environment' | 'minLevel' | 'release'
>

export type RulePreviewProps = {
  preview: PreviewState
  rule: PreviewedRule
}

export type PreviewResultProps = {
  preview: AlertPreview
  rule: PreviewedRule
  isRecounting: boolean
}

export type WeekChartProps = {
  history: WeekHistory
}

export type WeekColumnProps = {
  bucket: WeekBucket
  peak: number
  isActive: boolean
}

export type RecentMatchesProps = {
  matches: RecentMatch[]
  /** Of how many these are the latest. */
  total: PreviewCount
}

/** A local midnight, 0–1 across the chart. */
export type DayTick = {
  offset: number
  label: string
}
