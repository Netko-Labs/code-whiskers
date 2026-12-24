import { z } from 'zod'
import { FindingSchema, PullRequestSchema, ReviewSchema } from '../entities'
import { PULL_REQUEST_LIST_LIMIT, PULL_REQUEST_STATES } from '../values'
import { RepositorySlugSchema } from './project'
import { KnownStatusesSchema } from './review-list'

const OwnerSchema = z.object({ login: z.string() })
const TimeSchema = z.coerce.date()

/** A pull request as GitHub describes it, in its webhooks and in its API alike. */
export const GithubPullRequestSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string().nullish(),
  state: z.enum(['open', 'closed']),
  draft: z.boolean().default(false),
  user: OwnerSchema.nullish(),
  head: z.object({
    ref: z.string(),
    sha: z.string(),
    repo: z.object({ full_name: z.string() }).nullish(),
  }),
  base: z.object({
    ref: z.string(),
    sha: z.string(),
    repo: z.object({ id: z.number().int().nullish(), full_name: RepositorySlugSchema }),
  }),
  additions: z.number().int().default(0),
  deletions: z.number().int().default(0),
  created_at: TimeSchema.nullish(),
  /** What orders two descriptions of one pull request; without it, this one is the latest. */
  updated_at: TimeSchema.default(() => new Date()),
  closed_at: TimeSchema.nullish(),
  merged_at: TimeSchema.nullish(),
})
export type GithubPullRequest = z.infer<typeof GithubPullRequestSchema>

export const PullRequestEventSchema = z.object({
  action: z.string(),
  number: z.number().int().positive(),
  repository: z.object({ name: z.string(), owner: OwnerSchema }),
  changes: z.object({ base: z.unknown() }).partial().optional(),
  /** Undefined when we cannot read it: a push must not be lost over that, so GitHub is asked. */
  pull_request: GithubPullRequestSchema.optional().catch(undefined),
  installation: z.object({ id: z.number().int() }).nullish(),
  sender: OwnerSchema.nullish(),
})
export type PullRequestEvent = z.infer<typeof PullRequestEventSchema>

/** Someone pressed Re-run on GitHub: on one check, or on every check of a commit. */
export const CheckRerunEventSchema = z.object({
  action: z.literal('rerequested'),
  check_run: z.object({ name: z.string(), head_sha: z.string() }).optional(),
  check_suite: z.object({ head_sha: z.string() }).optional(),
  repository: z.object({ id: z.number().int(), full_name: RepositorySlugSchema }),
})
export type CheckRerunEvent = z.infer<typeof CheckRerunEventSchema>

const blankAsUnset = (value: unknown) => (value === '' ? undefined : value)
const PullRequestStateSchema = z.enum(PULL_REQUEST_STATES)

/** Where a page of pull requests ended: its last row, as `<updated at, in ms>_<id>`. */
export const PullRequestCursorSchema = z.codec(
  // Up to the year 5138: Postgres does not read the dates JavaScript writes past the year 9999.
  z.string().regex(/^\d{1,14}_[0-9a-f-]{36}$/),
  z.object({ updatedAt: z.date(), id: z.guid() }),
  {
    decode: (value) => {
      const [time = '', id = ''] = value.split('_')
      return { updatedAt: new Date(Number(time)), id }
    },
    encode: ({ updatedAt, id }) => `${updatedAt.getTime()}_${id}`,
  },
)

export const PullRequestListQuerySchema = z.object({
  state: z.preprocess(blankAsUnset, z.enum([...PULL_REQUEST_STATES, 'all']).default('open')),
  repository: z.preprocess(blankAsUnset, RepositorySlugSchema.optional()),
  /** Without it `latest` may be in any status. */
  status: z.preprocess(blankAsUnset, KnownStatusesSchema.optional()),
  cursor: z.preprocess(blankAsUnset, PullRequestCursorSchema.optional()),
  limit: z.preprocess(
    blankAsUnset,
    z.coerce.number().int().min(1).max(PULL_REQUEST_LIST_LIMIT).default(50),
  ),
})
export type PullRequestListQuery = z.infer<typeof PullRequestListQuerySchema>

export const SeverityCountsSchema = z.record(FindingSchema.shape.severity, z.number().int())
export type SeverityCounts = z.infer<typeof SeverityCountsSchema>

/** Where the pull request of a review stands on GitHub. */
export const PullRequestStandingSchema = PullRequestSchema.pick({
  state: true,
  isDraft: true,
  closedAt: true,
  mergedAt: true,
})
export type PullRequestStanding = z.infer<typeof PullRequestStandingSchema>

export const ReviewListItemSchema = ReviewSchema.extend({
  findingCount: z.number().int(),
  findingsBySeverity: SeverityCountsSchema,
  /** Null when no pull request row exists, which only a review older than the table can have. */
  pullRequest: PullRequestStandingSchema.nullable(),
})
export type ReviewListItem = z.infer<typeof ReviewListItemSchema>

export const PullRequestListItemSchema = PullRequestSchema.extend({
  /** The newest review the reader can take, whatever became of it: waiting, running, failed. */
  latest: ReviewListItemSchema.nullable(),
  /** The newest review that reached a verdict. */
  settled: ReviewListItemSchema.nullable(),
  pushes: z.number().int(),
})
export type PullRequestListItem = z.infer<typeof PullRequestListItemSchema>

export const PullRequestListSchema = z.object({
  pullRequests: z.array(PullRequestListItemSchema),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
  /** Per state, in the chosen repository or in all of them. */
  counts: z.record(PullRequestStateSchema, z.number().int()),
})
export type PullRequestList = z.infer<typeof PullRequestListSchema>
