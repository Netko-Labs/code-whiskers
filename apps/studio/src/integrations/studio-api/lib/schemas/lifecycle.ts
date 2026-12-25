import { z } from 'zod'

export const RESOLVE_MODES = ['now', 'next_release'] as const

/** What whiskers mirrors after a decision; it computes the release and archive targets itself. */
export const issueLifecycleSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  status: z.enum(['unresolved', 'resolved', 'archived']),
  resolvedInRelease: z.string().nullable(),
  resolvedAt: z.coerce.date().nullable(),
  archivedUntil: z.coerce.date().nullable(),
  archiveUntilEvents: z.number().nullable(),
  archiveUntilUsers: z.number().nullable(),
  regressedAt: z.coerce.date().nullable(),
  unarchivedAt: z.coerce.date().nullish(),
  eventCount: z.number(),
  userCount: z.number(),
  lastRelease: z.string().nullable(),
})

/** `mirrored: false` — studio saved the decision but whiskers has not caught up yet. */
export const issueLifecycleResultSchema = z.object({
  issues: z.array(issueLifecycleSchema),
  mirrored: z.boolean(),
})

/** `isGone: false` — some of it is still there, and studio goes on by itself until none is. */
export const issueDeletionResultSchema = z.object({ isGone: z.boolean() })
