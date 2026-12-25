import {
  type AnyPgColumn,
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { answeredFindings, jsonbAsText, type ReadChange } from '../lib'
import { FINDING_RECHECKS, LOOP_VERDICTS, PULL_REQUEST_STATES, REVIEW_STATUSES } from '../values'

/** GitHub's side of a pull request, from its webhooks. Reviews join it on owner, repo and number. */
export const pullRequestTable = pgTable(
  'pull_request',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    owner: text('owner').notNull(),
    repo: text('repo').notNull(),
    number: integer('number').notNull(),
    repositoryId: bigint('repository_id', { mode: 'number' }),
    installationId: bigint('installation_id', { mode: 'number' }),
    title: text('title'),
    author: text('author'),
    state: text('state', { enum: PULL_REQUEST_STATES }).notNull().default('open'),
    isDraft: boolean('is_draft').notNull().default(false),
    baseRef: text('base_ref'),
    headRef: text('head_ref'),
    headSha: text('head_sha'),
    /** The stack it is merged with and its layer there, 1 at the bottom; null when it stands alone. */
    stackNumber: integer('stack_number'),
    stackPosition: integer('stack_position'),
    /**
     * From when on a worker is to see whether GitHub still counts the verdict: it counts none from
     * before a pull request joined its stack. Null once it does.
     */
    stackDueAt: timestamp('stack_due_at'),
    openedAt: timestamp('opened_at'),
    closedAt: timestamp('closed_at'),
    mergedAt: timestamp('merged_at'),
    /** Last activity on GitHub; a row made from old reviews has its newest review's time. */
    updatedAt: timestamp('updated_at')
      .$defaultFn(() => new Date())
      .notNull(),
    /** When GitHub last told us. Null: `state` is a guess, from old reviews or GitHub's silence. */
    syncedAt: timestamp('synced_at'),
  },
  (t) => [
    uniqueIndex('pull_request_number').on(t.owner, t.repo, t.number),
    index('pull_request_repository').on(t.repositoryId),
    index('pull_request_state').on(t.state, t.updatedAt),
  ],
)

export const reviewTable = pgTable(
  'review',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    owner: text('owner').notNull(),
    repo: text('repo').notNull(),
    prNumber: integer('pr_number').notNull(),
    /** GitHub's ids survive a rename; null on reviews from before they were kept. */
    repositoryId: bigint('repository_id', { mode: 'number' }),
    installationId: bigint('installation_id', { mode: 'number' }),
    headSha: text('head_sha').notNull(),
    headRef: text('head_ref'),
    /** The branch the head was compared with; null on reviews from before it was kept. */
    baseRef: text('base_ref'),
    title: text('title'),
    author: text('author'),
    additions: integer('additions'),
    deletions: integer('deletions'),
    status: text('status', { enum: REVIEW_STATUSES }).notNull().default('pending'),
    verdict: text('verdict', { enum: ['approve', 'request_changes', 'comment'] }),
    loopVerdict: text('loop_verdict', { enum: LOOP_VERDICTS }),
    round: integer('round'),
    fixedSinceLastRound: text('fixed_since_last_round').array().notNull().default([]),
    /** Ids a second look at the code found to be wrong, whether or not GitHub closed their thread. */
    withdrawnSinceLastRound: text('withdrawn_since_last_round').array().notNull().default([]),
    /** The team-memory notes this review was given, for the merge brief. */
    memoryApplied: jsonb('memory_applied')
      .$type<{ kind: string; body: string }[]>()
      .notNull()
      .default([]),
    /** Notes that applied but did not fit the prompt. */
    memorySkipped: jsonb('memory_skipped')
      .$type<{ kind: string; body: string }[]>()
      .notNull()
      .default([]),
    /** Changed files no model read, whole or in part. */
    unreadFiles: text('unread_files').array().notNull().default([]),
    /** What else the reviewer did not know or look at, one sentence each, for whoever reads it. */
    remarks: text('remarks').array().notNull().default([]),
    summary: text('summary'),
    model: text('model'),
    /** The model that checked the findings, when it is not `model`. */
    verifyModel: text('verify_model'),
    // `docs`: a push that touched only docs, passed on the last round's verdict without a model.
    diffScope: text('diff_scope', { enum: ['full', 'delta', 'docs'] }),
    deltaFrom: text('delta_from'),
    /** Somebody asked for this reading: nothing that was read before stands in for it. */
    isAsked: boolean('is_asked'),
    /**
     * The change this verdict is about, to know it again on another commit or base. Null when it was
     * not read whole, and on reviews from before it was kept.
     */
    readChange: jsonbAsText('read_change').$type<ReadChange>(),
    /**
     * Findings answered on GitHub, as they stood: its own since it ended, and those of the review
     * before while it was read. None is open, so none is in `finding`; there one is again when its
     * answer is taken back.
     */
    answered: answeredFindings('answered').notNull().default([]),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    reasoningTokens: integer('reasoning_tokens'),
    cachedInputTokens: integer('cached_input_tokens'),
    turns: integer('turns'),
    /** Only what the provider reported: null is unknown, never free. */
    costUsd: doublePrecision('cost_usd'),
    /** The process running this review touches it; a running row gone quiet has lost its process. */
    heartbeatAt: timestamp('heartbeat_at'),
    createdAt: timestamp('created_at')
      .$defaultFn(() => new Date())
      .notNull(),
    /** When it left the queue; null while it waits, and on reviews from before it was kept. */
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
  },
  (t) => [
    index('review_pull_request').on(t.owner, t.repo, t.prNumber, t.createdAt),
    index('review_repository').on(t.repositoryId),
    index('review_created').on(t.createdAt),
  ],
)

export const findingTable = pgTable(
  'finding',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    reviewId: uuid('review_id')
      .notNull()
      // The type is named because a review holds findings too: neither could be inferred.
      .references((): AnyPgColumn => reviewTable.id, { onDelete: 'cascade' }),
    file: text('file').notNull(),
    line: integer('line'),
    severity: text('severity', { enum: ['low', 'medium', 'high', 'critical'] }).notNull(),
    category: text('category').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    suggestion: text('suggestion'),
    fingerprint: text('fingerprint'),
    doneWhen: text('done_when'),
    evidence: text('evidence'),
    sinceRound: integer('since_round'),
    threadUrl: text('thread_url'),
    /** What a second look came to: this round's at an earlier blocker, or one an agent disputed. */
    recheck: text('recheck', { enum: FINDING_RECHECKS }),
    /** What is still missing, or why nobody could look. */
    recheckReason: text('recheck_reason'),
    createdAt: timestamp('created_at')
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (t) => [index('finding_review').on(t.reviewId)],
)
