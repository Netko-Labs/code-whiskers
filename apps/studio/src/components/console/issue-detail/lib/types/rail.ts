import type { WhiskersIssue, WhiskersIssueDetail } from '@/integrations/whiskers'

export type IssueRailProps = {
  issue: WhiskersIssue
  detail: WhiskersIssueDetail | undefined
  isFailed: boolean
}

export type SpreadShade = `bg-foreground/${number}`

export type CountedValue = {
  value: string
  count: number
}

export type SpreadShare = {
  value: string
  percent: number
}

export type SpreadRow = {
  key: string
  /** Largest first; past the limit they are one `other`. */
  shares: SpreadShare[]
}

export type IssueSpreadView = {
  varied: SpreadRow[]
  /** Keys that never had another value. */
  constant: { key: string; value: string }[]
}

export type IssueSpreadProps = {
  detail: WhiskersIssueDetail
}

export type SpreadRowProps = {
  row: SpreadRow
}
