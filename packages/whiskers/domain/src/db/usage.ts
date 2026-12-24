import { bigint, date, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'
import { USAGE_KINDS } from '../values'

/** Rows stored per UTC day. Retention deletes the rows, never their count. */
export const usageDayTable = pgTable(
  'usage_day',
  {
    day: date('day', { mode: 'string' }).notNull(),
    kind: text('kind', { enum: USAGE_KINDS }).notNull(),
    /** No foreign key: a deleted project's volume still happened. Empty when a row has no project. */
    projectId: text('project_id').notNull().default(''),
    count: bigint('count', { mode: 'number' }).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.kind, t.projectId] })],
)

export type UsageDay = typeof usageDayTable.$inferSelect
