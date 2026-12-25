import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { insertProject } from '../src/mutations'
import { getLogPatterns, getLogs, getLogVolume } from '../src/queries'
import { sliceStarts } from '../src/queries/telemetry/utils'
import { ingestLogs } from '../src/telemetry'

const PROJECT = '7'
const NOW = Date.now()
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const line = (message: string, agoMs: number, environment: string | null = null) => ({
  service: 'checkout',
  level: 'INFO',
  severity: 9,
  message,
  environment,
  timestamp: new Date(NOW - agoMs),
})

const messages = async (page: Parameters<typeof getLogs>[0]) =>
  (await getLogs(page)).map((row) => row.message)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'k'.repeat(32) })
})

// Without it a look at the last hour reads every row since the last vacuum, a day of them or more.
test('new rows enter the index on time as they come, not with the next vacuum', async () => {
  const indexes = await db.execute(
    sql`select relname, reloptions from pg_class where relname like '%_brin' order by relname`,
  )
  expect([...indexes]).toEqual([
    { relname: 'log_line_timestamp_brin', reloptions: ['autosummarize=true'] },
    { relname: 'span_start_time_brin', reloptions: ['autosummarize=true'] },
  ])
})

describe('log lines come back newest first by their own time', () => {
  test('a line that arrives late stands where it happened, not on top', async () => {
    await ingestLogs(PROJECT, [line('first', 3 * MINUTE), line('third', MINUTE)])
    await ingestLogs(PROJECT, [line('second, late', 2 * MINUTE)])
    expect(await messages({})).toEqual(['third', 'second, late', 'first'])
  })

  test('paging neither repeats nor skips, also between lines of the same moment', async () => {
    const written = Array.from({ length: 11 }, (_, index) =>
      line(`line ${index}`, Math.floor(index / 4) * MINUTE),
    )
    await ingestLogs(PROJECT, written.toReversed())
    const read: string[] = []
    let before: number | undefined
    for (let page = 0; page < 5; page += 1) {
      const lines = await getLogs({ before, limit: 3 })
      read.push(...lines.map((row) => row.message))
      before = lines.at(-1)?.id
      if (lines.length < 3) break
    }
    expect(read).toEqual(await messages({}))
    expect(new Set(read).size).toBe(11)
  })

  test('a page reaches back past an empty stretch until it is full', async () => {
    await ingestLogs(PROJECT, [line('just now', 0), line('five days ago', 5 * DAY)])
    expect(await messages({ limit: 2 })).toEqual(['just now', 'five days ago'])
  })

  test('nothing is older than a line retention already took', async () => {
    await ingestLogs(PROJECT, [line('kept', MINUTE)])
    expect(await messages({ before: 1_000_000 })).toEqual([])
  })
})

test('an environment keeps its own lines apart in the stream and the histogram', async () => {
  await ingestLogs(PROJECT, [
    line('live', MINUTE, 'production'),
    line('trial', MINUTE, 'staging'),
    line('unnamed', MINUTE),
  ])
  expect(await messages({ environment: 'staging' })).toEqual(['trial'])
  const volume = await getLogVolume({ environment: 'production' }, 6)
  expect(volume.buckets.reduce((total, bucket) => total + bucket.info, 0)).toBe(1)
})

test('a span is asked for its own lines, not picked out of the last page of its trace', async () => {
  const written = (message: string, spanId: string, agoMs: number) => ({
    ...line(message, agoMs),
    traceId: 't1',
    spanId,
  })
  await ingestLogs(PROJECT, [
    written('charged', 's1', 3 * MINUTE),
    written('packed', 's2', 2 * MINUTE),
    written('shipped', 's2', MINUTE),
  ])
  expect(await messages({ traceId: 't1', limit: 2 })).toEqual(['shipped', 'packed'])
  expect(await messages({ traceId: 't1', spanId: 's1', limit: 2 })).toEqual(['charged'])
})

test('a trace id pasted into the search finds the lines of that trace, and those that name it', async () => {
  const traceId = '4fb7ef0a580d172fd7f8f7cf67c8f0b7'
  await ingestLogs(PROJECT, [
    { ...line('charged', MINUTE), traceId },
    line(`gave up on ${traceId}`, 2 * MINUTE),
    line('started', MINUTE),
  ])
  const found = ['charged', `gave up on ${traceId}`]
  expect(await messages({ query: traceId })).toEqual(found)
  expect(await messages({ query: traceId.toUpperCase() })).toEqual(found)
  expect(await messages({ traceId: traceId.toUpperCase() })).toEqual(['charged'])
})

test('a level nobody knows is found where the histogram counts it', async () => {
  await ingestLogs(PROJECT, [
    { ...line('signed in', MINUTE), level: 'AUDIT' },
    line('started', MINUTE),
    { ...line('gave up', MINUTE), level: 'ERROR' },
  ])
  const counted = async (levels: ('info' | 'error')[]) => {
    const { buckets } = await getLogVolume({ levels }, 6)
    return buckets.reduce((total, { info, error }) => total + info + error, 0)
  }
  expect((await messages({ levels: ['info'] })).toSorted()).toEqual(['signed in', 'started'])
  expect(await counted(['info'])).toBe(2)
  expect(await messages({ levels: ['error'] })).toEqual(['gave up'])
  expect(await counted(['info', 'error'])).toBe(3)
})

test('the loudest shape is not lost behind fifty newer ones when asked for the frequent ones', async () => {
  const name = (index: number) =>
    String.fromCharCode(97 + (index % 26), 97 + Math.floor(index / 26))
  const newer = Array.from({ length: 50 }, (_, index) => line(`step ${name(index)} done`, MINUTE))
  const loud = Array.from({ length: 9 }, () => line('cache is cold', 30 * MINUTE))
  await ingestLogs(PROJECT, [...loud, ...newer])

  const levels = ['info' as const]
  const [frequent] = await getLogPatterns({ levels, sort: 'frequent' })
  expect(frequent).toMatchObject({ pattern: 'cache is cold', count: 9 })
  const recent = await getLogPatterns({ levels })
  expect(recent.some((group) => group.pattern === 'cache is cold')).toBe(false)
})

test('the newest end is read first, then wider, and an empty window is read once', () => {
  const to = new Date(NOW)
  const starts = sliceStarts({ from: new Date(NOW - 1024 * MINUTE), to })
  const minutes = starts.map((start) => (NOW - start.getTime()) / MINUTE)
  expect(minutes).toEqual([1, 4, 16, 64, 256, 1024])
  expect(sliceStarts({ from: to, to })).toEqual([to])
})
