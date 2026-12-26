import { z } from 'zod'
import { TRIAGE_ITEM_KINDS, TRIAGE_STATUSES } from '../values'
import { RepositoryIdSchema } from './github'
import { MEMORY_PATH_MAX, MemoryLearnSchema } from './memory'

const ISSUE_STATUSES = ['unresolved', 'resolved', 'archived'] as const
const ISSUE_TRANSITIONS = ['regressed', 'unarchived'] as const
export const MAX_BULK_TRIAGE = 100
/** Whiskers adds it to what the issue has had, in a Postgres `integer`. */
const MAX_ARCHIVE_COUNT = 1_000_000_000

export const TriageItemSchema = z.object({
  scope: z.string().min(1).max(200),
  itemKind: z.enum(TRIAGE_ITEM_KINDS),
  itemRef: z.string().min(1).max(500),
})
export type TriageItem = z.infer<typeof TriageItemSchema>

const RECENT_ACTIVITY_LIMIT = 40
export const RecentTriageActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(RECENT_ACTIVITY_LIMIT),
})

export const TriageDecisionSchema = TriageItemSchema.extend({
  status: z.enum(TRIAGE_STATUSES),
  note: z.string().max(500).optional(),
  snoozedUntil: z.coerce.date().optional(),
})
export type TriageDecisionBody = z.infer<typeof TriageDecisionSchema>

/** One item by `itemRef`, or a selection by `itemRefs`. */
export const TriageAssignSchema = TriageItemSchema.extend({
  itemRef: z.string().min(1).max(500).optional(),
  itemRefs: z.array(z.string().min(1).max(500)).min(1).max(MAX_BULK_TRIAGE).optional(),
  assigneeUserId: z.string().min(1).nullable(),
}).refine((body) => body.itemRef !== undefined || body.itemRefs !== undefined, {
  message: 'itemRef or itemRefs is required',
})
export type TriageAssignBody = z.infer<typeof TriageAssignSchema>

export const TriageCommentSchema = TriageItemSchema.extend({
  body: z.string().trim().min(1).max(4_000, 'Keep it under 4,000 characters.'),
})
export type TriageCommentBody = z.infer<typeof TriageCommentSchema>

/**
 * Whiskers relays an `@code-whiskers ignore` from a repo insider on one of its own threads. `learn`
 * is the don't-flag note that comes with it, which older workers send on their own. GitHub may
 * deliver the word days after `saidAt`.
 */
export const FindingDismissSchema = z.object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  repositoryId: RepositoryIdSchema,
  file: z.string().min(1).max(MEMORY_PATH_MAX),
  title: z.string().min(1).max(300),
  note: z.string().max(500),
  learn: MemoryLearnSchema.pick({ body: true, sourceUrl: true, actor: true }).optional(),
  saidAt: z.coerce.date().optional(),
})
export type FindingDismissBody = z.infer<typeof FindingDismissSchema>

/** When a decision was made, to the microsecond, and its id. */
const DECISION_PLACE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}_[\da-f-]{36}$/

/** Whiskers asking what not to raise again; `after` is what the last answer named as `next`. */
export const SuppressionsQuerySchema = z.object({
  scope: z.string().min(1),
  repositoryId: RepositoryIdSchema,
  after: z.string().regex(DECISION_PLACE).optional(),
})

const IssueResolveSchema = z.object({ mode: z.enum(['now', 'next_release']) })

const ArchiveCountSchema = z.number().int().positive().max(MAX_ARCHIVE_COUNT)

const IssueArchiveSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('forever') }),
  z.object({ mode: z.literal('until'), until: z.coerce.date() }),
  z.object({ mode: z.literal('events'), count: ArchiveCountSchema }),
  z.object({ mode: z.literal('users'), count: ArchiveCountSchema }),
])
export type IssueArchive = z.infer<typeof IssueArchiveSchema>

/** What a decision held for one issue: an undo puts it back, where deciding again would move it. */
const IssueRestoreSchema = z.object({
  issueId: z.guid(),
  resolvedAt: z.coerce.date().nullish(),
  resolvedInRelease: z.string().max(200).nullish(),
  archiveUntilEvents: ArchiveCountSchema.nullish(),
  archiveUntilUsers: ArchiveCountSchema.nullish(),
})

const IssueLifecycleChangeSchema = z.object({
  issueIds: z.array(z.guid()).min(1).max(MAX_BULK_TRIAGE),
  status: z.enum(ISSUE_STATUSES),
  resolve: IssueResolveSchema.optional(),
  archive: IssueArchiveSchema.optional(),
  restore: z.array(IssueRestoreSchema).max(MAX_BULK_TRIAGE).optional(),
})

/** The body whiskers' `/internal/issues/lifecycle` takes: the project studio authorized. */
const WhiskersLifecycleSchema = IssueLifecycleChangeSchema.extend({
  projectId: z.string().min(1).max(200),
})
export type WhiskersLifecycleBody = z.infer<typeof WhiskersLifecycleSchema>

/** Issues live in whiskers projects, so a lifecycle change is only ever scoped to one. */
export const IssueLifecycleRequestSchema = IssueLifecycleChangeSchema.extend({
  scope: z
    .string()
    .regex(/^project:.+$/)
    .max(200),
})
export type IssueLifecycleRequest = z.infer<typeof IssueLifecycleRequestSchema>

/** One issue's mirrored lifecycle as whiskers returns it. */
const IssueLifecycleSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  status: z.enum(ISSUE_STATUSES),
  resolvedInRelease: z.string().nullable(),
  resolvedAt: z.coerce.date().nullable(),
  archivedUntil: z.coerce.date().nullable(),
  archiveUntilEvents: z.number().nullable(),
  archiveUntilUsers: z.number().nullable(),
  regressedAt: z.coerce.date().nullable(),
  /** Left out by a worker from before it remembered. */
  unarchivedAt: z.coerce.date().nullish(),
  eventCount: z.number(),
  userCount: z.number(),
  lastRelease: z.string().nullable(),
})
export type IssueLifecycle = z.infer<typeof IssueLifecycleSchema>

export const IssueLifecycleListSchema = z.object({ issues: z.array(IssueLifecycleSchema) })

/** One issue at a time: nobody can take it back. Studio keeps its id as text, in small letters. */
export const IssueDeleteRequestSchema = IssueLifecycleRequestSchema.pick({ scope: true }).extend({
  issueId: z.guid().toLowerCase(),
})
export type IssueDeleteRequest = z.infer<typeof IssueDeleteRequestSchema>

/** What whiskers answers; false says there was no such issue any more. */
export const IssueDeletedSchema = z.object({ deleted: z.boolean() })

/** Whiskers → studio: an issue a human had resolved or archived is open again. */
export const IssueTransitionBodySchema = z.object({
  issueId: z.guid(),
  projectId: z.string().min(1).max(200),
  kind: z.enum(ISSUE_TRANSITIONS),
  /** The event it came back on; null when its snooze was over. */
  eventId: z.string().max(200).nullish(),
  /** When it happened; the post can be minutes later when studio was away. */
  at: z.coerce.date().optional(),
  release: z.string().max(200).nullish(),
  // Older workers omit these; regression alerts then match only rules without those filters.
  title: z.string().max(500).nullish(),
  level: z.string().max(20).nullish(),
  environment: z.string().max(200).nullish(),
  repository: z.string().max(200).nullish(),
  repositoryOwnerId: z.number().int().nullish(),
})
export type IssueTransitionBody = z.infer<typeof IssueTransitionBodySchema>

/** Whiskers → studio: a project and everything it sent is gone; its triage rows can go too. */
export const ProjectDeletedBodySchema = z.object({ projectId: z.string().min(1).max(200) })
