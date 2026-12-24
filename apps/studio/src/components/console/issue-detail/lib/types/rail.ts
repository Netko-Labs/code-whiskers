import type { TriageActivity } from '@/integrations/studio-api'
import type { WhiskersIssue, WhiskersIssueDetail } from '@/integrations/whiskers'
import type { RingSpec } from '../../../shared/ring-state'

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

export type IssueActivityState = {
  entries: TriageActivity[]
  status: 'pending' | 'failed' | 'ready'
  retry: () => void
}

export type CommentDraft = {
  draft: string
  setDraft: (draft: string) => void
  post: () => void
}

export type IssueActivityProps = {
  issue: WhiskersIssue
}

export type IssueCommentBoxProps = {
  issue: WhiskersIssue
}

export type IssueActivityEntryProps = {
  view: ActivityView
}

export type ActivityData = TriageActivity['data']

export type ActivityView = {
  id: string
  who: string
  image: string | null
  /** Set when nobody did it: CodeWhiskers says what it saw. */
  ring: RingSpec | null
  text: string
  body: string | null
  at: Date
}
