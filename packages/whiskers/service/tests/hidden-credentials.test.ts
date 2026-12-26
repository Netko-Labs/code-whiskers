import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  eventTable,
  IssueListQuerySchema,
  issueTable,
  type SentryEvent,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { evaluateRule, previewCondition } from '../src/alerts'
import { ingestEvent, insertProject } from '../src/mutations'
import {
  getIssue,
  getIssueEvents,
  getIssues,
  getLogPatterns,
  getReopeningCause,
  getRepositoryIssues,
  getTraceContext,
} from '../src/queries'
import { ingestLogs, ingestSpans } from '../src/telemetry'
import { addEvent, addIssue, addProject, ago, MIN, NOW, rule } from './support/alerts'

const PROJECT = '7'
const TOLD = 'cannot reach postgres://app:s3cret@db/shop'

async function send(event: SentryEvent) {
  const stored = await ingestEvent(PROJECT, event)
  if (!stored) throw new Error('the event was not stored')
  return stored
}

const listed = async () => (await getIssues({ query: IssueListQuerySchema.parse({}) }))?.issues

const TRACE = 'a'.repeat(32)
const firingsOf = async (trigger: 'new_issue' | 'issue_frequency' | 'error_rate') =>
  (await evaluateRule(rule({ triggers: [trigger] }), NOW)).firings
/** Each way an error's text reaches somebody. */
const TELLERS: [string, (issueId: string) => Promise<unknown>][] = [
  ['the list', listed],
  ['its events', async (issueId) => getIssueEvents(issueId, { limit: 1 })],
  ['its trace', async () => getTraceContext(TRACE)],
  ['its return', async (issueId) => getReopeningCause({ issueId, kind: 'regressed', at: NOW })],
  [
    'its return, all of its events deleted',
    async (issueId) => {
      await db.delete(eventTable)
      return getReopeningCause({ issueId, kind: 'unarchived', at: NOW })
    },
  ],
  ['a review', async () => getRepositoryIssues('acme/shop')],
  ['an alert on a new issue', async () => firingsOf('new_issue')],
  ['an alert on a frequent one', async () => firingsOf('issue_frequency')],
  ['an alert on a noisy project', async () => firingsOf('error_rate')],
  ['the preview of a rule', async () => previewCondition(rule({}), NOW)],
]

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: '7'.repeat(32) })
})

test('an error is listed, titled and alerted on without the password in its text', async () => {
  const thrown = { exception: { values: [{ type: 'DbError', value: TOLD }] } }
  const { issueId } = await send(thrown)
  const shown = 'DbError: cannot reach postgres://app:[hidden]@db/shop'

  const [stored] = await db.select({ title: issueTable.title }).from(issueTable)
  expect(stored?.title).toBe(shown)
  expect((await getIssueEvents(issueId, { limit: 1 }))?.events[0]?.message).toBe(shown)
  expect(JSON.stringify([await listed(), await getIssue(issueId, '24h')])).not.toContain('s3cret')
})

test.each(TELLERS)('one stored before that reads the same: %s', async (_, tell) => {
  await addProject()
  const colored = `\u001b[31m${TOLD}\u001b[0m`
  const told = { title: colored, culprit: 'src/db.ts', lastSeen: new Date() }
  const issueId = await addIssue(told)
  const payload = { contexts: { trace: { trace_id: TRACE } } }
  await addEvent(issueId, { message: colored, payload })
  const span = { traceId: TRACE, spanId: 'b', parentSpanId: null, service: 'shop', name: 'pay' }
  await ingestSpans('1', [{ ...span, startTime: ago(MIN), durationMs: 1 }])

  const said = JSON.stringify(await tell(issueId))
  expect(said).toContain('cannot reach postgres://app:[hidden]@db/shop')
  expect(said).not.toContain('s3cret')
  expect(said).not.toContain('[31m')
  expect(said).not.toContain('[0m')
})

test('a log line that repeats the error is still known as its issue', async () => {
  const { issueId } = await send({ message: TOLD })
  const line = { service: 'shop', level: 'ERROR', severity: 17, timestamp: new Date() }
  await ingestLogs(PROJECT, [{ ...line, message: TOLD }])
  expect(await getLogPatterns()).toMatchObject([{ issueId }])
})

test('values nobody is shown count as one', async () => {
  const boom = (secret: string, step: number): SentryEvent => ({
    message: 'boom',
    tags: { api_key: secret, callback: `https://shop.test/?token=${secret}`, max_tokens: step },
  })
  await send(boom('s3cret', 1))
  const { issueId } = await send(boom('an0ther', 2))

  expect((await getIssue(issueId, '24h'))?.tags).toEqual([
    { key: 'api_key', values: [{ value: '[hidden]', count: 2 }] },
    { key: 'callback', values: [{ value: 'https://shop.test/?token=[hidden]', count: 2 }] },
    {
      key: 'max_tokens',
      values: [
        { value: '1', count: 1 },
        { value: '2', count: 1 },
      ],
    },
  ])
})
