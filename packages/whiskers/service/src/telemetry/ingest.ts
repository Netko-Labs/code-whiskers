import { createLogger } from '@code-whiskers/logger'
import {
  eventTable,
  logLineTable,
  type Project,
  projectKeyTable,
  projectTable,
  spanTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, eq, lt, type SQL, sql } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { retentionDays } from '../limits'
import { announce } from '../realtime'
import { DAY_MS } from '../shared/time'
import { touchKey, touchProject } from '../tracker'
import { INSERT_BATCH } from './constants'
import type { LogLineInput, SpanInput } from './types'

const logger = createLogger('whiskers-telemetry')

/** OTLP exporters send a header, not a DSN: one of the project's enabled keys identifies it. */
export async function projectForKey(key: string | undefined): Promise<Project | undefined> {
  if (!key) return undefined
  const [row] = await db
    .select({ project: projectTable, keyId: projectKeyTable.id })
    .from(projectKeyTable)
    .innerJoin(projectTable, eq(projectTable.id, projectKeyTable.projectId))
    .where(and(eq(projectKeyTable.publicKey, key), eq(projectKeyTable.isEnabled, true)))
    .limit(1)
  if (!row) return undefined
  touchKey(row.keyId)
  return row.project
}

/** All or nothing: after a failure the exporter sends the whole export again. */
async function insertInBatches<T>(
  rows: T[],
  insert: (tx: Pick<typeof db, 'insert'>, batch: T[]) => Promise<unknown>,
): Promise<void> {
  await db.transaction(async (tx) => {
    for (let index = 0; index < rows.length; index += INSERT_BATCH) {
      await insert(tx, rows.slice(index, index + INSERT_BATCH))
    }
  })
}

export async function ingestLogs(projectId: string, rows: LogLineInput[]): Promise<number> {
  await insertInBatches(rows, (tx, batch) =>
    tx.insert(logLineTable).values(batch.map((row) => ({ ...row, projectId }))),
  )
  announce('logs')
  if (rows.length > 0) touchProject(projectId, 'log')
  return rows.length
}

/** Postgres keeps microseconds; the driver would write a Date's milliseconds. */
function startOf({ startTime, startMicros = 0 }: SpanInput): SQL {
  const micros = String(startMicros).padStart(3, '0')
  return sql`${startTime.toISOString().replace('Z', micros)}::timestamp`
}

export async function ingestSpans(projectId: string, rows: SpanInput[]): Promise<number> {
  await insertInBatches(rows, (tx, batch) =>
    tx.insert(spanTable).values(
      batch.map(({ startMicros, ...row }) => ({
        ...row,
        projectId,
        startTime: startOf({ ...row, startMicros }),
      })),
    ),
  )
  announce('traces')
  if (rows.length > 0) touchProject(projectId, 'span')
  return rows.length
}

/**
 * Counted by Postgres: once the window is made shorter, there can be more rows than fit in memory.
 * Such a deletion takes long, so it runs in a transaction, whose connection no other statement gets.
 */
const removeFrom = (table: PgTable, isExpired: SQL): Promise<number> =>
  db.transaction(async (tx) => {
    const removed = tx.$with('removed').as(
      tx
        .delete(table)
        .where(isExpired)
        .returning({ row: sql`1`.as('row') }),
    )
    const [total] = await tx.with(removed).select({ rows: count() }).from(removed)
    return total?.rows ?? 0
  })

/**
 * Raw telemetry is kept for the days Settings → General or the env says, then deleted by time. Error
 * events get a longer window of their own; their issue keeps its count and first/last seen.
 */
export async function expireTelemetry(
  now = new Date(),
): Promise<{ logs: number; spans: number; events: number }> {
  const days = await retentionDays()
  if (!days) {
    logger.warn('studio did not say how long to keep telemetry — nothing deleted this time')
    return { logs: 0, spans: 0, events: 0 }
  }
  const cutoff = new Date(now.getTime() - days.telemetry * DAY_MS)
  const eventCutoff = new Date(now.getTime() - days.errors * DAY_MS)
  const [logs, spans, events] = await Promise.all([
    removeFrom(logLineTable, lt(logLineTable.timestamp, cutoff)),
    removeFrom(spanTable, lt(spanTable.startTime, cutoff)),
    removeFrom(eventTable, lt(eventTable.receivedAt, eventCutoff)),
  ])
  return { logs, spans, events }
}
