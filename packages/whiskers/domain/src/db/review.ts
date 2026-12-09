import { integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { LOOP_VERDICTS } from '../values'

export const reviewTable = pgTable('review', {
  id: uuid('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  owner: text('owner').notNull(),
  repo: text('repo').notNull(),
  prNumber: integer('pr_number').notNull(),
  headSha: text('head_sha').notNull(),
  headRef: text('head_ref'),
  title: text('title'),
  author: text('author'),
  additions: integer('additions'),
  deletions: integer('deletions'),
  status: text('status', { enum: ['pending', 'running', 'completed', 'failed'] })
    .notNull()
    .default('pending'),
  verdict: text('verdict', { enum: ['approve', 'request_changes', 'comment'] }),
  loopVerdict: text('loop_verdict', { enum: LOOP_VERDICTS }),
  round: integer('round'),
  fixedSinceLastRound: text('fixed_since_last_round').array().notNull().default([]),
  /** The team-memory notes this review was given, for the merge brief. */
  memoryApplied: jsonb('memory_applied')
    .$type<{ kind: string; body: string }[]>()
    .notNull()
    .default([]),
  summary: text('summary'),
  model: text('model'),
  // `docs`: a push that touched only docs, passed on the last round's verdict without a model.
  diffScope: text('diff_scope', { enum: ['full', 'delta', 'docs'] }),
  deltaFrom: text('delta_from'),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  reasoningTokens: integer('reasoning_tokens'),
  createdAt: timestamp('created_at')
    .$defaultFn(() => new Date())
    .notNull(),
  completedAt: timestamp('completed_at'),
})

export const findingTable = pgTable('finding', {
  id: uuid('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  reviewId: uuid('review_id')
    .notNull()
    .references(() => reviewTable.id, { onDelete: 'cascade' }),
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
  createdAt: timestamp('created_at')
    .$defaultFn(() => new Date())
    .notNull(),
})
