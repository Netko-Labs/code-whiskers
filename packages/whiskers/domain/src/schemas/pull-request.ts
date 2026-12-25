import { z } from 'zod'
import { FindingSchema, PullRequestSchema, ReviewSchema } from '../entities'
import {
  MAX_SCOPE_LENGTH,
  PULL_REQUEST_BANDS,
  PULL_REQUEST_LIST_LIMIT,
  PULL_REQUEST_STATES,
} from '../values'
import { QueryTextSchema, RepositorySlugSchema } from './project'
import { LoopVerdictSchema } from './review-contract'
import { KnownStatusesSchema } from './review-list'
import { GithubStackSchema } from './stack'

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
  /** Null when it stands alone, and when we cannot read it: a push must not be lost over that. */
  stack: GithubStackSchema.nullish().catch(null),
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
})
export type PullRequestEvent = z.infer<typeof PullRequestEventSchema>

/** Someone pressed Re-run on GitHub: on one check, or on every check of a commit. */
export const CheckRerunEventSchema = z.object({
  action: z.literal('rerequested'),
  /** `external_id` is the number of the pull request we opened the check for. */
  check_run: z
    .object({ name: z.string(), head_sha: z.string(), external_id: z.string().nullish() })
    .optional(),
  check_suite: z.object({ head_sha: z.string() }).optional(),
  repository: z.object({ id: z.number().int(), full_name: RepositorySlugSchema }),
})
export type CheckRerunEvent = z.infer<typeof CheckRerunEventSchema>

const blankAsUnset = (value: unknown) => (value === '' ? undefined : value)
const PullRequestStateSchema = z.enum(PULL_REQUEST_STATES)

const PullRequestBandSchema = z.enum(PULL_REQUEST_BANDS)
export type PullRequestBand = z.infer<typeof PullRequestBandSchema>

// Up to the year 5138: Postgres does not read the dates JavaScript writes past the year 9999.
const CURSOR_PATTERN = new RegExp(
  `^(?:(?<band>${PULL_REQUEST_BANDS.join('|')})\\.)?(?<time>\\d{1,14})_(?<id>[0-9a-f-]{36})$`,
)

/**
 * Where a page of pull requests ended: its last row, as `<updated at, in ms>_<id>`, after
 * `<band>.` in the list of the open ones.
 */
export const PullRequestCursorSchema = z.codec(
  z.string().regex(CURSOR_PATTERN),
  z.object({ band: PullRequestBandSchema.optional(), updatedAt: z.date(), id: z.guid() }),
  {
    decode: (value) => {
      const { band, time, id = '' } = CURSOR_PATTERN.exec(value)?.groups ?? {}
      return {
        band: PullRequestBandSchema.optional().parse(band),
        updatedAt: new Date(Number(time)),
        id,
      }
    },
    encode: ({ band, updatedAt, id }) => `${band ? `${band}.` : ''}${updatedAt.getTime()}_${id}`,
  },
)

const PullRequestRefSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[\w.-]+\/[\w.-]+#\d{1,9}$/, 'owner/name#number')

/** Pull requests by name, between commas. More than a page holds are refused, never cut. */
const PullRequestRefsSchema = z
  .string()
  .max(MAX_SCOPE_LENGTH)
  .transform((refs) => refs.split(','))
  .pipe(z.array(PullRequestRefSchema).max(PULL_REQUEST_LIST_LIMIT))

export const PullRequestListQuerySchema = z.object({
  state: z.preprocess(blankAsUnset, z.enum([...PULL_REQUEST_STATES, 'all']).default('open')),
  repository: z.preprocess(blankAsUnset, RepositorySlugSchema.optional()),
  /** All of an organization's; its `repository` is narrower and wins. */
  owner: z.preprocess(blankAsUnset, QueryTextSchema.trim().max(100).optional()),
  /** Part of the title, the author, the branch or `owner/repo#number`. */
  q: z.preprocess(blankAsUnset, QueryTextSchema.trim().max(200).optional()),
  author: z.preprocess(blankAsUnset, QueryTextSchema.trim().max(100).optional()),
  /** Only these, each as `owner/repo#number`: what studio knows of them no filter here can ask. */
  refs: z.preprocess(blankAsUnset, PullRequestRefsSchema.optional()),
  /** Without it `latest` may be in any status. */
  status: z.preprocess(blankAsUnset, KnownStatusesSchema.optional()),
  cursor: z.preprocess(blankAsUnset, PullRequestCursorSchema.optional()),
  limit: z.preprocess(
    blankAsUnset,
    z.coerce.number().int().min(1).max(PULL_REQUEST_LIST_LIMIT).default(50),
  ),
})
export type PullRequestListQuery = z.infer<typeof PullRequestListQuerySchema>

const SeverityCountsSchema = z.record(FindingSchema.shape.severity, z.number().int())
export type SeverityCounts = z.infer<typeof SeverityCountsSchema>

/** Where the pull request of a review stands on GitHub. */
const PullRequestStandingSchema = PullRequestSchema.pick({
  state: true,
  isDraft: true,
  closedAt: true,
  mergedAt: true,
})

const ReviewListItemSchema = ReviewSchema.omit({
  isAsked: true,
  readChange: true,
  answered: true,
}).extend({
  findingCount: z.number().int(),
  findingsBySeverity: SeverityCountsSchema,
  /** Null when no pull request row exists, which only a review older than the table can have. */
  pullRequest: PullRequestStandingSchema.nullable(),
})
export type ReviewListItem = z.infer<typeof ReviewListItemSchema>

/** One round of the loop, as the last review with its number left it. */
const PullRequestRoundSchema = z.object({
  reviewId: z.uuid(),
  round: z.number().int().positive(),
  verdict: LoopVerdictSchema,
})
export type PullRequestRound = z.infer<typeof PullRequestRoundSchema>

const PullRequestListItemSchema = PullRequestSchema.omit({ stackDueAt: true }).extend({
  /** Null once it is merged or closed. */
  band: PullRequestBandSchema.nullable(),
  /** The newest review the reader can take, whatever became of it: waiting, running, failed. */
  latest: ReviewListItemSchema.nullable(),
  /** The newest review that reached a verdict. */
  settled: ReviewListItemSchema.nullable(),
  /** The last ones, oldest first. */
  rounds: z.array(PullRequestRoundSchema),
  /** What `settled` still holds against it: its findings without those a person dismissed. */
  open: SeverityCountsSchema,
  /** How many findings that hold a merge its rounds raised so far, each counted once. */
  raised: z.number().int(),
  /** How many of its commits came up for review; asking for one again is no push. */
  pushes: z.number().int(),
})
export type PullRequestListItem = z.infer<typeof PullRequestListItemSchema>

const PullRequestListSchema = z.object({
  pullRequests: z.array(PullRequestListItemSchema),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
  /** Per state, of everything the filters let through. */
  counts: z.record(PullRequestStateSchema, z.number().int()),
  /** The open ones by what they wait for; null in a list of others. */
  bands: z.record(PullRequestBandSchema, z.number().int()).nullable(),
})
export type PullRequestList = z.infer<typeof PullRequestListSchema>
