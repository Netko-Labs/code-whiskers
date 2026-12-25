import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { ingestEvent, insertProject } from '../src/mutations'
import { getIssueEvent, getLogPatterns, getLogs, getTrace, getTraces } from '../src/queries'
import { ingestLogs, ingestSpans } from '../src/telemetry'

const PROJECT = '7'
const TRACE = 'a'.repeat(32)
const TOLD = 'cannot reach postgres://app:s3cret@db/shop'
const SHOWN = 'cannot reach postgres://app:[hidden]@db/shop'

const line = (message: string, attributes: Record<string, unknown> = {}) => ({
  service: 'shop',
  level: 'ERROR',
  severity: 17,
  message,
  attributes,
  traceId: TRACE,
  timestamp: new Date(),
})

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'k'.repeat(32) })
})

test('a line names its attributes, and those that open something without what they hold', async () => {
  const kept = {
    'http.route': '/login',
    'gen_ai.usage.input_tokens': 512,
    'app.is_cookie_set': true,
    'http.request.header.cookie': [],
    retries: 0,
  }
  await ingestLogs(PROJECT, [
    line(TOLD, {
      ...kept,
      'http.request.header.authorization': ['Basic YWRhOnMzY3JldA=='],
      'db.password': 's3cret',
      'user.card.number': 'ends in 4242',
      'order.reference': 4242424242424242,
      'process.command_args': ['serve', '--token=s3cret'],
      login: { user: 'ada', secrets: { otp: '123456' } },
    }),
  ])
  const [shown] = await getLogs({})
  expect(shown).toMatchObject({ message: SHOWN, traceId: TRACE })
  expect(shown?.attributes).toEqual({
    ...kept,
    'http.request.header.authorization': ['[hidden]'],
    'db.password': '[hidden]',
    'user.card.number': '[hidden]',
    'order.reference': '[hidden]',
    'process.command_args': ['serve', '--token=[hidden]'],
    login: { user: 'ada', secrets: { otp: '[hidden]' } },
  })
})

test('a pattern has a gap there like any that varies, so its words still find the lines', async () => {
  await ingestLogs(PROJECT, [line('login refused, password=opensesame for ada')])
  const [pattern] = await getLogPatterns()
  expect(pattern?.pattern).toBe('login refused, password=<str> for ada')
  expect(pattern?.samples[0]?.message).toBe('login refused, password=[hidden] for ada')
  expect(await getLogs({ query: 'login refused, password=' })).toHaveLength(1)
})

test('a span, its events and the list of traces read the same', async () => {
  const address = 'https://shop.test/reset?token=s3cret'
  await ingestSpans(PROJECT, [
    {
      traceId: TRACE,
      spanId: 'b',
      parentSpanId: null,
      service: 'shop',
      name: `GET ${address}`,
      startTime: new Date(),
      durationMs: 4,
      attributes: { 'url.full': address },
      events: [
        {
          name: 'exception',
          timestamp: new Date().toISOString(),
          attributes: { 'exception.message': TOLD },
        },
      ],
    },
  ])
  const [shown] = await getTrace(TRACE)
  expect(shown).toMatchObject({
    name: 'GET https://shop.test/reset?token=[hidden]',
    attributes: { 'url.full': 'https://shop.test/reset?token=[hidden]' },
    events: [{ name: 'exception', attributes: { 'exception.message': SHOWN } }],
  })
  expect((await getTraces({ sort: 'recent' }))[0]?.rootName).toBe(shown?.name)
})

test('so do the lines an error stands among', async () => {
  await ingestLogs(PROJECT, [line(TOLD)])
  const stored = await ingestEvent(PROJECT, {
    message: 'Boom',
    contexts: { trace: { trace_id: TRACE } },
  })
  const event = await getIssueEvent(stored?.issueId ?? '', 'latest')
  expect(event?.logs.map(({ message }) => message)).toEqual([SHOWN])
})
