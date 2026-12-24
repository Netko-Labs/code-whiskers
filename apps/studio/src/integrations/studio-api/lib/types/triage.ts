import type { z } from 'zod'
import type {
  recentTriageActivitySchema,
  TRIAGE_ACTIVITY_KINDS,
  TRIAGE_ITEM_KINDS,
  TRIAGE_STATUSES,
  triageActivitySchema,
  triageCommentSchema,
  triageRecordSchema,
} from '../schemas'

export type TriageRecord = z.infer<typeof triageRecordSchema>
export type TriageComment = z.infer<typeof triageCommentSchema>
export type TriageStatusValue = (typeof TRIAGE_STATUSES)[number]
export type TriageItemKind = (typeof TRIAGE_ITEM_KINDS)[number]
export type TriageItemRef = {
  scope: string
  itemKind: TriageItemKind
  itemRef: string
}

export type TriageDecision = TriageItemRef & {
  status: TriageStatusValue
  note?: string
  snoozedUntil?: Date
}

export type TriageActivity = z.infer<typeof triageActivitySchema>
export type RecentTriageActivity = z.infer<typeof recentTriageActivitySchema>
export type TriageActivityKind = (typeof TRIAGE_ACTIVITY_KINDS)[number]
export type TriageItemRefs = Omit<TriageItemRef, 'itemRef'> & { itemRefs: string[] }
