import { z } from 'zod'
import {
  DEFAULT_ISSUE_PAGE,
  HISTOGRAM_PERIODS,
  ISSUE_LIST_STATUSES,
  ISSUE_SORTS,
  ISSUE_STATUSES,
  ISSUE_TRANSITIONS,
  MAX_EVENT_NAME,
  MAX_ISSUE_PAGE,
  MAX_LIFECYCLE_ISSUES,
  RESOLVE_MODES,
} from '../values'
import { OverviewQuerySchema } from './overview'
import { ProjectScopeSchema, QueryTextSchema } from './project'

const IssueStatusSchema = z.enum(ISSUE_STATUSES)

const ResolveSchema = z.object({ mode: z.enum(RESOLVE_MODES) })

const ArchiveSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('forever') }),
  z.object({ mode: z.literal('until'), until: z.coerce.date() }),
  z.object({ mode: z.literal('events'), count: z.number().int().positive() }),
  z.object({ mode: z.literal('users'), count: z.number().int().positive() }),
])

/** What a decision held for one issue: an undo puts it back, where deciding again would move it. */
const IssueRestoreSchema = z.object({
  issueId: z.guid(),
  resolvedAt: z.coerce.date().nullish(),
  resolvedInRelease: z.string().max(MAX_EVENT_NAME).nullish(),
  archiveUntilEvents: z.number().int().positive().nullish(),
  archiveUntilUsers: z.number().int().positive().nullish(),
})
export type IssueRestore = z.infer<typeof IssueRestoreSchema>

/**
 * Studio → whiskers: a human's lifecycle decision, mirrored so ingest can act on it. `projectId`
 * is the project studio authorized; ids outside it are left alone.
 */
export const IssueLifecycleBodySchema = z.object({
  projectId: z.string().min(1).max(200),
  issueIds: z.array(z.guid()).min(1).max(MAX_LIFECYCLE_ISSUES),
  status: IssueStatusSchema,
  resolve: ResolveSchema.optional(),
  archive: ArchiveSchema.optional(),
  restore: z.array(IssueRestoreSchema).max(MAX_LIFECYCLE_ISSUES).optional(),
})
export type IssueLifecycleBody = z.infer<typeof IssueLifecycleBodySchema>

/** Studio → whiskers: somebody it let in deletes this issue of this project. */
export const IssueDeleteBodySchema = IssueLifecycleBodySchema.pick({ projectId: true }).extend({
  issueId: z.guid(),
})
export type IssueDeleteBody = z.infer<typeof IssueDeleteBodySchema>

const PageLimitSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_ISSUE_PAGE)
  .default(DEFAULT_ISSUE_PAGE)

export const IssueListQuerySchema = ProjectScopeSchema.extend({
  status: z.enum(ISSUE_LIST_STATUSES).default('unresolved'),
  environment: QueryTextSchema.max(200).optional(),
  release: QueryTextSchema.max(200).optional(),
  q: QueryTextSchema.max(200).optional(),
  /** Only issues that came back from resolved within the badge window. */
  regressed: z.enum(['true', 'false']).optional(),
  /** Only what waits for a person: open and new, regressed or spiking. */
  attention: z.enum(['true', 'false']).optional(),
  /** Only issues an archive that ran out brought back, within the same window. */
  returned: z.enum(['true', 'false']).optional(),
  sort: z.enum(ISSUE_SORTS).default('last_seen'),
  ids: z.string().max(4_000).optional(),
  cursor: z.string().max(400).optional(),
  limit: PageLimitSchema,
})
export type IssueListQuery = z.infer<typeof IssueListQuerySchema>

const HistogramPeriodSchema = z.enum(HISTOGRAM_PERIODS)
export type HistogramPeriod = z.infer<typeof HistogramPeriodSchema>

export const IssueDetailQuerySchema = z.object({
  period: HistogramPeriodSchema.default('14d'),
  offset: OverviewQuerySchema.shape.offset,
})

export const IssueEventsQuerySchema = z.object({
  cursor: z.string().max(400).optional(),
  limit: PageLimitSchema,
})

const IssueTransitionSchema = z.enum(ISSUE_TRANSITIONS)
export type IssueTransition = z.infer<typeof IssueTransitionSchema>

/** `[sortValue, id]`: a date sort carries an ISO string, a count sort a number. */
export const CursorSchema = z.tuple([z.union([z.string(), z.number()]), z.guid()])

// Parsed apart from the event so an odd `user` never drops the event itself.
export const SentryUserSchema = z.looseObject({
  id: z.union([z.string(), z.number()]).nullish(),
  email: z.string().nullish(),
  ip_address: z.string().nullish(),
  username: z.union([z.string(), z.number()]).nullish().catch(undefined),
})
