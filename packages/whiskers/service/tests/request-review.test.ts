import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { requestReview } from '../src'

type Answer = () => Response | Promise<Response>

const refused = (status: number) => Response.json({ message: `HTTP ${status}` }, { status })
const pull = (sha: string, state = 'open') =>
  Response.json({
    head: { sha, ref: 'feature', repo: { full_name: 'acme/shop' } },
    base: { sha: 'base', repo: { full_name: 'acme/shop' } },
    state,
    title: 'A pull request',
    body: null,
    user: { login: 'mina' },
    additions: 1,
    deletions: 0,
  })

/**
 * One commit per read, then the last one again. A review whose commit is no longer the newest posts
 * nothing, which spares the tests octokit's three seconds between two calls that notify people.
 */
const commits =
  (...shas: string[]) =>
  () =>
    pull(shas.length > 1 ? (shas.shift() ?? '') : (shas[0] ?? ''))

let answerForPull: Answer
const TOKEN = { id: 1, token: 'fake', expires_at: '2099-01-01T00:00:00Z', permissions: {} }

/** GitHub as far as a review needs it. Every diff is empty, so no review here asks a model. */
async function github(url: URL, init: RequestInit = {}): Promise<Response> {
  if (init.method === 'POST' || url.pathname.endsWith('/installation')) return Response.json(TOKEN)
  if (!/\/pulls\/\d+$/.test(url.pathname)) return Response.json([])
  const isDiff = new Headers(init.headers).get('accept')?.includes('diff')
  return isDiff ? new Response('') : await answerForPull()
}

// Never taken back: a review goes on after its test, and its next call must not reach GitHub.
const realFetch = globalThis.fetch
globalThis.fetch = Object.assign(
  (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    return url.hostname === 'api.github.com' ? github(url, init) : realFetch(input, init)
  },
  { preconnect: realFetch.preconnect },
)

// Every test asks about its own pull request: a head stays taken for as long as its review runs.
let prNumber = 100
const ask = () => requestReview({ owner: 'acme', repo: 'shop', prNumber })

async function finishedReviews() {
  for (;;) {
    const rows = await db.select().from(reviewTable)
    if (rows.length > 0 && rows.every(({ status }) => status !== 'running')) return rows
    await Bun.sleep(5)
  }
}

beforeEach(async () => {
  prNumber += 1
  await emptyTestDatabase(db)
})

afterEach(() => {
  jest.useRealTimers()
})

describe('a review is asked for', () => {
  test('and starts on the commit the answer names, also when a newer one lands meanwhile', async () => {
    answerForPull = commits('aaaaaaa1', 'bbbbbbb2')
    expect(await ask()).toEqual({ state: 'started', message: 'Reviewing aaaaaaa.' })
    expect((await finishedReviews()).map(({ headSha }) => headSha)).toEqual(['aaaaaaa1'])
  })

  test('by two people at the same moment, and one of them is told it already runs', async () => {
    answerForPull = commits('ccccccc3', 'ccccccc3', 'ddddddd4')
    const states = (await Promise.all([ask(), ask()])).map(({ state }) => state)
    expect(states.sort()).toEqual(['running', 'started'])
    expect(await finishedReviews()).toHaveLength(1)
  })

  test('for a pull request that just closed', async () => {
    answerForPull = () => pull('eeeeeee5', 'closed')
    expect(await ask()).toEqual({ state: 'closed', message: 'This pull request is closed.' })
  })

  test.each([401, 403, 404])(
    'and GitHub refuses with %d: the answer says what to check',
    async (code) => {
      answerForPull = () => refused(code)
      const { state, message } = await ask()
      expect(state).toBe('unreachable')
      expect(message).toContain('still has access to it')
    },
  )

  test.each([
    ['never answers', () => new Promise<Response>(() => {})],
    ['keeps failing', () => refused(500)],
  ])('and GitHub %s: whoever asked is told to try again, within ten seconds', async (_, answer) => {
    jest.useFakeTimers()
    answerForPull = answer
    const request = ask()
    for (let second = 0; second < 10; second += 1) {
      for (let turn = 0; turn < 20; turn += 1) await Promise.resolve()
      jest.advanceTimersByTime(1_000)
    }
    expect(await request).toEqual({
      state: 'unreachable',
      message: 'GitHub is not answering right now. Try again in a minute.',
    })
  })
})
