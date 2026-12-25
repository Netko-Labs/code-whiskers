import { z } from 'zod'

export const TRIAGE_STATUSES = [
  'open',
  'resolved',
  'archived',
  'snoozed',
  'tracked',
  'approved',
  'dismissed',
] as const

export const TRIAGE_ITEM_KINDS = ['issue', 'review', 'log', 'finding'] as const

export const triageRecordSchema = z.object({
  scope: z.string(),
  itemKind: z.enum(TRIAGE_ITEM_KINDS),
  itemRef: z.string(),
  status: z.enum(TRIAGE_STATUSES),
  assigneeUserId: z.string().nullable(),
  snoozedUntil: z.coerce.date().nullable(),
  note: z.string().nullable(),
  updatedAt: z.coerce.date(),
  resolveMode: z.string().nullish(),
  archiveMode: z.string().nullish(),
  archiveValue: z.string().nullish(),
  /** Null when CodeWhiskers decided, undefined from a studio that does not say. */
  decidedByUserId: z.string().nullish(),
  decidedByName: z.string().nullish(),
  decidedByImage: z.string().nullish(),
})

export const triageRecordListSchema = z.array(triageRecordSchema)

export const TRIAGE_ACTIVITY_KINDS = [
  'resolved',
  'unresolved',
  'archived',
  'regressed',
  'unarchived',
  'assigned',
  'commented',
  'done',
  'snoozed',
  'moved_back',
] as const

/** Activity and comments merged, oldest first; a null actor is CodeWhiskers itself. */
export const triageActivitySchema = z.object({
  id: z.string(),
  kind: z.string(),
  actorUserId: z.string().nullable().default(null),
  actorName: z.string().nullable().default(null),
  actorImage: z.string().nullable().default(null),
  data: z.record(z.string(), z.unknown()).nullable().default(null),
  body: z.string().nullable().default(null),
  createdAt: z.coerce.date(),
})

export const triageActivityListSchema = z.array(triageActivitySchema)

/** Newest first, across every item the user can see; the item says where it happened. */
export const recentTriageActivitySchema = triageActivitySchema.omit({ body: true }).extend({
  scope: z.string(),
  itemKind: z.enum(TRIAGE_ITEM_KINDS),
  itemRef: z.string(),
})

export const recentTriageActivityListSchema = z.array(recentTriageActivitySchema)

export const triageCommentSchema = z.object({
  id: z.string(),
  body: z.string(),
  createdAt: z.coerce.date(),
  authorUserId: z.string().nullable(),
  authorName: z.string().nullable(),
  authorImage: z.string().nullable(),
})

export const triageCommentListSchema = z.array(triageCommentSchema)
