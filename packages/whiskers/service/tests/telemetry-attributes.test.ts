import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eventTable, logLineTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { ingestEvent, insertProject } from '../src/mutations'
import { getLogs, getLogVolume, getTraceContext } from '../src/queries'
import { ingestLogs, ingestSpans, parseLogs, parseTraces, payloadOf } from '../src/telemetry'
import { parseStoreEvent } from '../src/tracker'

const PROJECT = '7'
const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736'
const NOW = Date.now()
const nanos = (ms: number) => `${ms}000000`

const service = (name: string) => ({
  attributes: [{ key: 'service.name', value: { stringValue: name } }],
})

const logs = (...records: { message: string; attributes: object[] }[]) =>
  parseLogs({
    resourceLogs: [
      {
        resource: service('checkout'),
        scopeLogs: [
          {
            logRecords: records.map((record) => ({
              timeUnixNano: nanos(NOW),
              severityNumber: 17,
              body: { stringValue: record.message },
              attributes: record.attributes as never,
            })),
          },
        ],
      },
    ],
  }).rows

const messagesWith = async (attrs: Record<string, string>) =>
  (await getLogs({ attrs })).map((line) => line.message)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'k'.repeat(32) })
})

describe('an attribute filter', () => {
  test('finds the line that carries it, whatever the type of its value', async () => {
    await ingestLogs(
      PROJECT,
      logs(
        {
          message: 'declined',
          attributes: [
            { key: 'http.status_code', value: { intValue: '402' } },
            { key: 'user.plan', value: { stringValue: 'team' } },
            { key: 'retried', value: { boolValue: false } },
            {
              key: 'cart',
              value: {
                kvlistValue: { values: [{ key: 'items', value: { intValue: '3' } }] },
              },
            },
          ],
        },
        {
          message: 'accepted',
          attributes: [{ key: 'http.status_code', value: { intValue: '200' } }],
        },
      ),
    )
    expect(await messagesWith({ 'http.status_code': '402' })).toEqual(['declined'])
    expect(await messagesWith({ 'user.plan': 'team', retried: 'false' })).toEqual(['declined'])
    expect(await messagesWith({ cart: '{"items":3}' })).toEqual(['declined'])
    expect(await messagesWith({ 'user.plan': 'free' })).toEqual([])
  })

  test('text the database cannot hold is cleaned on its way in, and stays findable', async () => {
    const record = {
      body: { stringValue: 'a\u0000b' },
      attributes: [{ key: 'user', value: { stringValue: 'x\u0000y\ud83d' } }],
    }
    const sent = JSON.stringify({ resourceLogs: [{ scopeLogs: [{ logRecords: [record] }] }] })
    await ingestLogs(PROJECT, parseLogs(payloadOf(new TextEncoder().encode(sent)) ?? {}).rows)
    expect(await messagesWith({ user: 'xy\ufffd' })).toEqual(['ab'])
  })

  test('one stored line that cannot be opened does not fail the filter for the others', async () => {
    const lineOf = (message: string, user: string) => ({
      projectId: PROJECT,
      service: 'checkout',
      level: 'INFO',
      message,
      attributes: { user },
      timestamp: new Date(NOW),
    })
    await db
      .insert(logLineTable)
      .values([
        lineOf('nul', 'x\u0000'),
        lineOf('half a pair', '\ud83d'),
        lineOf('fine', 'x'),
        lineOf('another control character', '\u001b[31m'),
        lineOf('the escape as plain text', String.raw`x\u0000`),
      ])
    expect(await messagesWith({ user: 'x' })).toEqual(['fine'])
    expect(await messagesWith({ user: '\u001b[31m' })).toEqual(['another control character'])
    expect(await messagesWith({ user: String.raw`x\u0000` })).toEqual(['the escape as plain text'])
    expect(await messagesWith({ user: String.raw`{"x":"\u0000"}` })).toEqual([])
  })

  test('a value nested deeper than Postgres can read back is cut on its way in', async () => {
    const levels = 20_000
    const deep = `${'{"arrayValue":{"values":['.repeat(levels)}${']}}'.repeat(levels)}`
    const record = (message: string, value: string) =>
      `{"body":{"stringValue":"${message}"},"attributes":[{"key":"cart","value":${value}}]}`
    const records = [record('deep', deep), record('fine', '{"stringValue":"empty"}')].join()
    const sent = `{"resourceLogs":[{"scopeLogs":[{"logRecords":[${records}]}]}]}`
    await ingestLogs(PROJECT, parseLogs(payloadOf(new TextEncoder().encode(sent)) ?? {}).rows)
    expect(await messagesWith({ cart: 'empty' })).toEqual(['fine'])
  })

  test('a value a row can hold is not cut by the JSON around it', () => {
    const nested = (levels: number) =>
      [
        '{"kvlistValue":{"values":[{"key":"a","value":'.repeat(levels),
        String.raw`{"stringValue":"end\u0000"}`,
        '}]}}'.repeat(levels),
      ].join('')
    const attributes = [60, 20_000].map((levels) => `{"key":"${levels}","value":${nested(levels)}}`)
    const sent = `{"resourceLogs":[{"scopeLogs":[{"logRecords":[{"attributes":[${attributes}]}]}]}]}`
    const [row] = parseLogs(payloadOf(new TextEncoder().encode(sent)) ?? {}).rows
    expect(JSON.stringify(row?.attributes)).toStartWith(
      `{"60":${'{"a":'.repeat(60)}"end"${'}'.repeat(60)},"20000":{"a":`,
    )
  })

  test('narrows the histogram to the same lines', async () => {
    await ingestLogs(
      PROJECT,
      logs(
        { message: 'a', attributes: [{ key: 'region', value: { stringValue: 'eu' } }] },
        { message: 'b', attributes: [{ key: 'region', value: { stringValue: 'us' } }] },
      ),
    )
    const volume = await getLogVolume({ attrs: { region: 'eu' }, to: new Date(NOW + 1_000) }, 6)
    expect(volume.buckets.reduce((total, bucket) => total + bucket.error, 0)).toBe(1)
  })
})

const errorIn = (traceId: string, message: string) =>
  ingestEvent(PROJECT, {
    event_id: crypto.randomUUID(),
    level: 'error',
    message,
    contexts: { trace: { trace_id: traceId } },
  })

describe('a trace', () => {
  beforeEach(async () => {
    await ingestSpans(
      PROJECT,
      parseTraces({
        resourceSpans: [
          {
            resource: service('checkout'),
            scopeSpans: [
              {
                spans: [
                  {
                    traceId: TRACE,
                    spanId: 's1',
                    name: 'POST /pay',
                    startTimeUnixNano: nanos(NOW),
                    endTimeUnixNano: nanos(NOW + 120),
                  },
                ],
              },
            ],
          },
        ],
      }).rows,
    )
  })

  test('lists the error events its SDK tagged with its id, and no others', async () => {
    await errorIn(TRACE, 'card declined')
    await errorIn('f'.repeat(32), 'unrelated')

    const context = await getTraceContext(TRACE)
    expect(context.errors.map((error) => error.title)).toEqual(['card declined'])
    expect(context.issues).toBe(1)
  })

  test('an error it ran into again and again is one line with how often', async () => {
    await errorIn(TRACE, 'item not found')
    await errorIn(TRACE, 'card declined')
    await errorIn(TRACE, 'item not found')

    const { errors, issues } = await getTraceContext(TRACE)
    expect(errors.map(({ title, count }) => [title, count])).toEqual([
      ['item not found', 2],
      ['card declined', 1],
    ])
    expect(issues).toBe(2)
  })

  test('errors of the same moment are listed most frequent first', async () => {
    const often = { aaaaa: 2, bbbbb: 4, ccccc: 1, ddddd: 3 }
    for (const [title, count] of Object.entries(often)) {
      for (let sent = 0; sent < count; sent += 1) await errorIn(TRACE, title)
    }
    await db.update(eventTable).set({ receivedAt: new Date(NOW) })
    const { errors } = await getTraceContext(TRACE)
    expect(errors.map((error) => error.title)).toEqual(['bbbbb', 'ddddd', 'aaaaa', 'ccccc'])
  })

  test('an event nested deeper than Postgres can read back does not take the others along', async () => {
    const deep = `${'['.repeat(20_000)}${']'.repeat(20_000)}`
    const sent = `{"event_id":"deep","level":"error","message":"deep","extra":{"tree":${deep}},
      "contexts":{"trace":{"trace_id":"${TRACE}"}}}`
    const event = parseStoreEvent(new TextEncoder().encode(sent))
    if (event) await ingestEvent(PROJECT, event)
    await errorIn(TRACE, 'card declined')
    const { errors } = await getTraceContext(TRACE)
    expect(errors.map((error) => error.title).sort()).toEqual(['card declined', 'deep'])
  })

  test('says how many issues there were when it lists only the first', async () => {
    const kinds = Array.from({ length: 22 }, (_, index) => String.fromCharCode(97 + index))
    for (const kind of kinds) await errorIn(TRACE, `${kind.repeat(5)} failed`)
    const { errors, issues } = await getTraceContext(TRACE)
    expect(errors.length).toBe(20)
    expect(issues).toBe(22)
  })
})
