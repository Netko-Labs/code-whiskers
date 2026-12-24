import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import { user } from './auth'
import { organization } from './github'

/**
 * A view someone wants back: which page, and in `params` its whole search, scope included. `tab`,
 * `query` and `service` are what views saved before `params` carried.
 */
export const savedQuery = pgTable(
  'saved_query',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    section: text('section', { enum: ['live-logs', 'traces', 'issues'] }).notNull(),
    tab: integer('tab').notNull().default(0),
    query: text('query'),
    service: text('service'),
    params: jsonb('params').$type<Record<string, unknown>>().notNull().default({}),
    /** Opens for every member of `installation_id`; only the owner changes or deletes it. */
    isShared: boolean('is_shared').notNull().default(false),
    /** Uninstalling leaves the view to its owner alone. */
    installationId: bigint('installation_id', { mode: 'number' }).references(
      () => organization.installationId,
      { onDelete: 'set null' },
    ),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('saved_query_user').on(t.userId),
    index('saved_query_installation').on(t.installationId),
  ],
)
