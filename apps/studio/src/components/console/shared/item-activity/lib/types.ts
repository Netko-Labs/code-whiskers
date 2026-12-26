import type { TriageActivity, TriageItemRef } from '@/integrations/studio-api'
import type { RingSpec } from '../../ring-state'

export type ItemActivityProps = {
  /** What the decisions and comments are kept under. */
  subject: TriageItemRef
  /** "issue", "log pattern": what the comment is about. */
  noun: string
  /** An issue's own, for the ring of what nobody did. */
  level?: string
}

export type CommentBoxProps = Pick<ItemActivityProps, 'subject' | 'noun'>

export type ActivityEntryProps = {
  view: ActivityView
}

export type ItemActivityState = {
  /** The organization that keeps them, when the viewer is not in it. */
  foreignOwner: string | null
  entries: TriageActivity[]
  status: 'pending' | 'failed' | 'owner-failed' | 'ready'
  retry: () => void
}

export type CommentDraft = {
  draft: string
  setDraft: (draft: string) => void
  post: () => void
}

export type ActivityData = TriageActivity['data']

export type ActivityView = {
  who: string
  image: string | null
  /** Set when nobody did it: Whiskers says what it saw. */
  ring: RingSpec | null
  text: string
  body: string | null
  at: Date
}
