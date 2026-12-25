import {
  bigint,
  boolean,
  index,
  integer,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { jsonbAsText } from '../lib'
import { ISSUE_STATUSES } from '../values'

/** Sentry SDKs want a numeric project id; a sequence never hands a deleted project's id out again. */
export const projectIdSequence = pgSequence('project_id_seq')

/** Sentry DSN shape is `http://<publicKey>@host/<projectId>`: the id is the DSN path segment. */
export const projectTable = pgTable('project', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  repository: text('repository'),
  /**
   * When that link last led to another repository or another account; null while it is the one the
   * project was created with. A new name for the same one does not count.
   */
  repositoryLinkedAt: timestamp('repository_linked_at'),
  /** GitHub's ids of the linked repository and its account. Null until GitHub was asked. */
  repositoryId: bigint('repository_id', { mode: 'number' }),
  repositoryOwnerId: bigint('repository_owner_id', { mode: 'number' }),
  /** The link those two are about: a worker from before them changes the link and leaves them. */
  repositoryKnownAs: text('repository_known_as'),
  /** Pre-0007 single key, copied into `project_key`; read by nothing, kept for a rollback. */
  legacyPublicKey: text('public_key'),
  createdAt: timestamp('created_at')
    .$defaultFn(() => new Date())
    .notNull(),
  /** When each signal last arrived: kept here because reading it off millions of rows is a scan. */
  lastEventAt: timestamp('last_event_at'),
  lastLogAt: timestamp('last_log_at'),
  lastSpanAt: timestamp('last_span_at'),
})

/** What SDKs send as `sentry_key` (or OTLP as a bearer); any enabled key of a project ingests. */
export const projectKeyTable = pgTable(
  'project_key',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    projectId: text('project_id')
      .notNull()
      .references(() => projectTable.id, { onDelete: 'cascade' }),
    publicKey: text('public_key').notNull(),
    label: text('label').notNull(),
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdAt: timestamp('created_at')
      .$defaultFn(() => new Date())
      .notNull(),
    lastUsedAt: timestamp('last_used_at'),
  },
  (t) => [
    uniqueIndex('project_key_public_key').on(t.publicKey),
    index('project_key_project').on(t.projectId),
  ],
)

export const issueTable = pgTable(
  'issue',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    projectId: text('project_id')
      .notNull()
      .references(() => projectTable.id, { onDelete: 'cascade' }),
    fingerprint: text('fingerprint').notNull(),
    title: text('title').notNull(),
    level: text('level').notNull().default('error'),
    /** A mirror of studio's decision, so ingest can reopen and lists can filter without a call. */
    status: text('status', { enum: ISSUE_STATUSES }).notNull().default('unresolved'),
    /** Resolved in next release: the release after this one regresses it; null resolves now. */
    resolvedInRelease: text('resolved_in_release'),
    resolvedAt: timestamp('resolved_at'),
    archivedUntil: timestamp('archived_until'),
    /** Target totals, not deltas: ingest compares them to `event_count` / `user_count`. */
    archiveUntilEvents: integer('archive_until_events'),
    archiveUntilUsers: integer('archive_until_users'),
    regressedAt: timestamp('regressed_at'),
    /** The last time an archive ran out; like `regressed_at`, a later decision keeps it. */
    unarchivedAt: timestamp('unarchived_at'),
    eventCount: integer('event_count').notNull().default(0),
    userCount: integer('user_count').notNull().default(0),
    /** Kept here because the event it came with is the first one retention deletes. */
    firstRelease: text('first_release'),
    lastRelease: text('last_release'),
    /** Top in-app frame of the newest event that had one: `module:function`. */
    culprit: text('culprit'),
    firstSeen: timestamp('first_seen')
      .$defaultFn(() => new Date())
      .notNull(),
    lastSeen: timestamp('last_seen')
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex('issue_project_fingerprint').on(t.projectId, t.fingerprint),
    index('issue_project_status_last_seen').on(t.projectId, t.status, t.lastSeen),
  ],
)

export const eventTable = pgTable(
  'event',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    eventId: text('event_id'),
    projectId: text('project_id')
      .notNull()
      .references(() => projectTable.id, { onDelete: 'cascade' }),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issueTable.id, { onDelete: 'cascade' }),
    level: text('level').notNull().default('error'),
    message: text('message').notNull(),
    environment: text('environment'),
    release: text('release'),
    /** sha256 of the SDK's user id, else email, else IP; null when the event names nobody. */
    userKey: text('user_key'),
    payload: jsonbAsText('payload').$type<Record<string, unknown>>().notNull(),
    receivedAt: timestamp('received_at')
      .$defaultFn(() => new Date())
      .notNull(),
  },
  // SDKs retry envelopes with the same event_id; null ids stay distinct.
  (t) => [
    uniqueIndex('event_project_event_id').on(t.projectId, t.eventId),
    index('event_issue_received').on(t.issueId, t.receivedAt),
    index('event_issue_user').on(t.issueId, t.userKey),
    index('event_project_release').on(t.projectId, t.release, t.receivedAt),
    index('event_project_environment').on(t.projectId, t.environment),
    index('event_project_release_environment').on(t.projectId, t.release, t.environment),
  ],
)
