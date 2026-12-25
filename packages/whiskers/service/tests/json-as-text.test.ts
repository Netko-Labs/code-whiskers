import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eventTable, logLineTable, spanTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { ingestEvent, insertProject } from '../src/mutations'

const PROJECT = '7'

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'k'.repeat(32) })
})

// Bun 1.4 never gives back the memory of a jsonb parameter, and these are written all day.
test('an event, a log line and a span send their JSON as text', () => {
  const now = new Date()
  const line = { projectId: PROJECT, service: 'shop', attributes: { route: '/' } }
  const inserts = [
    db
      .insert(eventTable)
      .values({ projectId: PROJECT, issueId: crypto.randomUUID(), message: 'x', payload: {} }),
    db.insert(logLineTable).values({ ...line, level: 'INFO', message: 'x', timestamp: now }),
    db.insert(spanTable).values({
      ...line,
      traceId: 'a',
      spanId: 'b',
      name: 'GET /',
      startTime: now,
      durationMs: 1,
      events: [],
    }),
  ]
  const asText = inserts.map(
    (insert) => insert.toSQL().sql.match(/to_jsonb\(\$\d+::text\)/g)?.length,
  )
  expect(asText).toEqual([1, 1, 2])
})

test('the document is stored as it always was, a JSON string, and reads back unchanged', async () => {
  const event = {
    event_id: 'e1',
    message: 'ñandú 猫 "quoted"\n\\u0000 is six characters here',
    tags: { count: 1, none: null, list: [true, { deep: 'x' }] },
  }
  await ingestEvent(PROJECT, event as never)
  const stored = await db
    .select({
      payload: eventTable.payload,
      kind: sql<string>`jsonb_typeof(${eventTable.payload})`,
      text: sql<string>`${eventTable.payload} #>> '{}'`,
    })
    .from(eventTable)
  expect(stored).toEqual([{ payload: event, kind: 'string', text: JSON.stringify(event) }])
})
