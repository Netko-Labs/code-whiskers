import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { issueTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { insertProject } from '../src/mutations'
import { getLogPatterns } from '../src/queries'
import { ingestLogs } from '../src/telemetry'

const PROJECT = '7'
const OTHER = '8'
const MINUTE = 60_000
const TITLE = "TypeError: Cannot read properties of undefined (reading 'unit_amount')"
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE)

const failure = (message: string, minutesAgo = 5) => ({
  service: 'checkout',
  level: 'ERROR',
  severity: 17,
  message,
  timestamp: ago(minutesAgo),
})

async function open(title: string, fields: Partial<typeof issueTable.$inferInsert> = {}) {
  const [issue] = await db
    .insert(issueTable)
    .values({ projectId: PROJECT, fingerprint: title, title, ...fields })
    .returning({ id: issueTable.id })
  if (!issue) throw new Error('the issue was not stored')
  return issue.id
}

/** What each pattern in the log says about the issues, newest pattern first. */
async function told(messages: string[], projectId = PROJECT) {
  await ingestLogs(
    projectId,
    messages.map((message) => failure(message)),
  )
  return (await getLogPatterns()).map((pattern) => pattern.issueId)
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: '7'.repeat(32) })
  await insertProject({ id: OTHER, name: 'api', publicKey: '8'.repeat(32) })
})

describe('a log pattern that only repeats an issue names it', () => {
  test.each([
    `unhandled ${TITLE}`,
    TITLE,
    `Uncaught (in promise) ${TITLE}`,
    `[error] unhandledRejection: ${TITLE}`,
    "Cannot read properties of undefined (reading 'unit_amount')",
    `${TITLE}\n    at priceOf (src/pricing/price.ts:41:9)\n    at checkout (src/checkout.ts:12:3)`,
  ])('%j', async (message) => {
    const issueId = await open(TITLE)
    expect(await told([message])).toEqual([issueId])
  })

  test('also when the stored title still has terminal colors', async () => {
    const issueId = await open(`\u001b[31m${TITLE}\u001b[0m`)
    expect(await told([TITLE])).toEqual([issueId])
  })

  test('also when both name another id each time', async () => {
    const issueId = await open('ChunkLoadError: Loading chunk 4821 failed.')
    expect(await told(['Loading chunk 17 failed.', 'Loading chunk 4821 failed.'])).toEqual([
      issueId,
    ])
  })

  test('the open one speaks for it when a closed one reads the same', async () => {
    await open(TITLE, { fingerprint: 'old', status: 'resolved', resolvedAt: ago(1) })
    const issueId = await open(TITLE, { lastSeen: ago(600) })
    expect(await told([TITLE])).toEqual([issueId])
  })
})

describe('a log pattern that tells something else stands for itself', () => {
  test.each([
    ['another message', 'job invoice-export stalled (attempt 1 of 3)'],
    ['another type of error', TITLE.replace('TypeError', 'RangeError')],
    ['more than the issue says', `${TITLE} while pricing a cart`],
  ])('%s', async (_, message) => {
    await open(TITLE)
    expect(await told([message])).toEqual([null])
  })

  test('one other name among its lines is another problem, though they read as one pattern', async () => {
    await open(TITLE)
    expect(await told([TITLE, TITLE.replace('unit_amount', 'currency')])).toEqual([null])
  })

  test('the same words in another project', async () => {
    await open(TITLE)
    expect(await told([TITLE], OTHER)).toEqual([null])
  })
})

describe('lines nobody would write', () => {
  // Read letter by letter from every blank line on, each of these takes a hundredth of a second.
  test('hundreds of long ones, blank to the end, do not hold the worker up', async () => {
    const issueId = await open('checkout 1 failed')
    const blank = '\n '.repeat(3_900)
    await ingestLogs(
      PROJECT,
      Array.from({ length: 600 }, (_, line) => failure(`checkout ${line} failed${blank}`)),
    )
    const start = performance.now()
    expect(await getLogPatterns()).toMatchObject([{ issueId, count: 600 }])
    expect(performance.now() - start).toBeLessThan(1_000)
  })
})

describe('an issue somebody closed', () => {
  test('answers for the lines written before that, not for the ones since', async () => {
    const issueId = await open(TITLE, { status: 'resolved', resolvedAt: ago(4) })
    expect(await told([TITLE])).toEqual([issueId])
    await ingestLogs(PROJECT, [failure(TITLE, 1)])
    expect(await getLogPatterns()).toMatchObject([{ issueId: null, count: 2 }])
  })

  test('answers until the release it is fixed in arrives', async () => {
    const waiting = { status: 'resolved', resolvedAt: ago(60), resolvedInRelease: 'web@1' } as const
    const issueId = await open(TITLE, waiting)
    expect(await told([TITLE])).toEqual([issueId])
  })

  test('answers for as long as it is archived', async () => {
    const issueId = await open(TITLE, { status: 'archived' })
    expect(await told([TITLE])).toEqual([issueId])
  })
})
