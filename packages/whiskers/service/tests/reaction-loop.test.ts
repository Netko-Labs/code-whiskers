import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { scanDue, startReactionLoop } from '../src/reactions/loop'
import { createThreadWatch } from '../src/reactions/threads'
import * as client from '../src/review/github/client'
import { noteQuota } from '../src/review/github/quota'
import * as recompute from '../src/review/recompute'
import { CUT_OFF_PATIENCE_MS, POSTING_PATIENCE_MS } from '../src/review/run/constants'
import * as failure from '../src/review/run/failure'
import * as studio from '../src/shared/studio/studio-client'
import { eventually } from './support/eventually'
import { fakeGithub, httpError } from './support/github'
import { insertReview } from './support/reviews'
import { restComments, threadNode, threadsPage } from './support/threads'

const COMMENTS = 'GET /repos/{owner}/{repo}/pulls/{pull_number}/comments'
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const SLOW = 15 * MINUTE

const now = Date.now()
const ago = (ms: number) => new Date(now - ms)

let github: ReturnType<typeof fakeGithub>
/** What GitHub lists as the review comments of a pull request. */
let listed: (owner: string, prNumber: number) => unknown

beforeEach(async () => {
  await emptyTestDatabase(db)
  listed = () => restComments(threadNode())
  github = fakeGithub({
    [COMMENTS]: ({ owner, pull_number: number }) => listed(String(owner), Number(number)),
    ResolvedThreads: {},
  })
  spyOn(failure, 'confirmEnding').mockResolvedValue(undefined)
  spyOn(recompute, 'applyDecision').mockResolvedValue({ state: 'no_review' })
  // Nothing is watched any more: what earlier tests looked at is forgotten.
  await scanDue(now)
})
afterEach(() => mock.restore())

async function reviewed(prNumber: number, at: Date, owner = 'acme') {
  await insertReview({ owner, repo: 'shop', prNumber, headSha: 'aaaaaaa1', createdAt: at })
}

/** The pull requests that were weighed again so far, in order. */
const weighed = () =>
  (recompute.applyDecision as ReturnType<typeof mock>).mock.calls.map(
    ([ref]) => (ref as { prNumber: number }).prNumber,
  )

/** The pull requests a pass that begins then looks at, in order. */
async function lookedAt(at: number): Promise<number[]> {
  const before = github.to(COMMENTS).length
  await scanDue(at)
  return github
    .to(COMMENTS)
    .slice(before)
    .map(({ pull_number: number }) => Number(number))
}

test('the worker looks every minute, the first time after the one it replaces is gone', async () => {
  await reviewed(1, ago(HOUR))
  const later = spyOn(globalThis, 'setTimeout').mockReturnValue(0 as never)
  const repeat = spyOn(globalThis, 'setInterval').mockReturnValue(0 as never)
  startReactionLoop()
  const [first, ...others] = [...later.mock.calls, ...repeat.mock.calls]
  later.mockRestore()
  expect(others).toEqual([])
  expect(first?.[1]).toBe(MINUTE)
  expect(first?.[1]).toBeGreaterThan(POSTING_PATIENCE_MS + CUT_OFF_PATIENCE_MS)
  await Bun.sleep(50)
  expect(github.to(COMMENTS)).toEqual([])

  first?.[0]()
  await eventually(() => expect(github.to(COMMENTS)).toHaveLength(1))
})

describe('how often a pull request is looked at', () => {
  test('every minute while people are at work on it, every quarter of an hour after days', async () => {
    await reviewed(1, ago(HOUR))
    await reviewed(2, ago(10 * DAY))
    await reviewed(3, ago(31 * DAY))
    expect(await lookedAt(now)).toEqual([1, 2])
    expect(await lookedAt(now + MINUTE)).toEqual([1])
    expect(await lookedAt(now + SLOW)).toEqual([1, 2])
  })

  test('less often once it is closed, and no more after a day', async () => {
    await reviewed(1, ago(2 * HOUR))
    const closed = { owner: 'acme', repo: 'shop', number: 1, state: 'merged' } as const
    await db.insert(pullRequestTable).values({ ...closed, closedAt: ago(HOUR) })
    expect(await lookedAt(now)).toEqual([1])
    expect(await lookedAt(now + MINUTE)).toEqual([])
    expect(await lookedAt(now + SLOW)).toEqual([1])
    expect(await lookedAt(now + DAY)).toEqual([])
  })

  test('less often while no finding is on it, until it is reviewed again', async () => {
    listed = () => []
    await reviewed(1, ago(HOUR))
    expect(await lookedAt(now)).toEqual([1])
    expect(await lookedAt(now + MINUTE)).toEqual([])
    await reviewed(1, new Date(now + MINUTE))
    expect(await lookedAt(now + 2 * MINUTE)).toEqual([1])
  })

  test('less often while GitHub does not serve it', async () => {
    await reviewed(1, ago(HOUR))
    expect(await lookedAt(now)).toEqual([1])
    listed = () => {
      throw httpError(404)
    }
    expect(await lookedAt(now + MINUTE)).toEqual([1])
    expect(await lookedAt(now + 2 * MINUTE)).toEqual([])
    expect(await lookedAt(now + MINUTE + SLOW)).toEqual([1])
  })

  test('as often as ever after GitHub only stumbled', async () => {
    listed = () => {
      throw httpError(502)
    }
    await reviewed(1, ago(HOUR))
    expect(await lookedAt(now)).toEqual([1])
    expect(await lookedAt(now + MINUTE)).toEqual([1])
  })
})

describe('an account', () => {
  const quota = (remaining: number, resetsAt: number) => ({
    'x-ratelimit-limit': '5000',
    'x-ratelimit-remaining': String(remaining),
    'x-ratelimit-reset': String(Math.floor(resetsAt / 1_000)),
  })

  test('whose quota is nearly spent waits for the next hour, and it alone', async () => {
    await reviewed(1, ago(2 * HOUR), 'spent')
    await reviewed(2, ago(HOUR), 'acme')
    noteQuota('Spent', quota(900, now + HOUR))
    expect(await lookedAt(now)).toEqual([2])
    noteQuota('Spent', quota(4_900, now + HOUR))
    expect(await lookedAt(now + MINUTE)).toEqual([2, 1])
  })

  test('whose quota runs low while a new worker weighs its pull requests keeps the rest', async () => {
    for (const number of [1, 2, 3]) await reviewed(number, ago(number * HOUR), 'tired')
    let remaining = 900
    spyOn(recompute, 'applyDecision').mockImplementation(async () => {
      noteQuota('tired', quota(remaining, now + HOUR))
      return { state: 'no_review' }
    })
    await scanDue(now)
    expect(weighed()).toEqual([1])
    remaining = 4_900
    noteQuota('tired', quota(remaining, now + HOUR))
    await scanDue(now + MINUTE)
    expect(weighed()).toEqual([1, 2, 3])
  })

  /** Installations no other test speaks of: the last answer about each is remembered. */
  function studioSays(isApproved: (installationId: number) => boolean) {
    spyOn(studio, 'readFromStudio').mockImplementation((async (path: string, asked, fallback) => {
      const standing = { isApproved: isApproved(Number(asked.id)), isKnown: true }
      const value = path === 'installation' ? standing : fallback
      return { value, headers: new Headers(), isKnown: true }
    }) as typeof studio.readFromStudio)
  }

  test('whose approval was taken back is left alone, and asked about by every pass', async () => {
    spyOn(client, 'installationIdOf').mockResolvedValue(901)
    let isApproved = false
    studioSays(() => isApproved)
    await reviewed(1, ago(HOUR), 'let-go')
    expect(await lookedAt(now)).toEqual([])
    expect(weighed()).toEqual([])
    isApproved = true
    expect(await lookedAt(now + MINUTE)).toEqual([1])
    expect(weighed()).toEqual([1])
  })

  test('that installed the App anew is judged by the installation it has now', async () => {
    const installationIdOf = async (_owner: string, _repo: string, isFresh = false) =>
      isFresh ? 903 : 902
    spyOn(client, 'installationIdOf').mockImplementation(installationIdOf)
    let approved = 902
    studioSays((id) => id === approved)
    await reviewed(1, ago(HOUR))
    expect(await lookedAt(now)).toEqual([1])
    approved = 903
    expect(await lookedAt(now + MINUTE)).toEqual([1])
    approved = 904
    expect(await lookedAt(now + 2 * MINUTE)).toEqual([])
  })

  test('GitHub keeps waiting holds up no other, and is not asked twice', async () => {
    await reviewed(1, ago(2 * HOUR), 'waits')
    await reviewed(2, ago(HOUR), 'acme')
    let answer = (_: unknown[]) => {}
    const held = new Promise((resolve) => {
      answer = resolve
    })
    listed = (owner) => (owner === 'waits' ? held : restComments(threadNode()))
    const first = scanDue(now)
    await eventually(() => expect(github.to(COMMENTS)).toHaveLength(2))
    expect(await lookedAt(now + MINUTE)).toEqual([2])
    answer([])
    await first
    expect(await lookedAt(now + SLOW)).toEqual([2, 1])
  })
})

describe('resolved conversations', () => {
  const pulls = [1, 2].map((prNumber) => ({
    ref: { owner: 'acme', repo: 'shop', prNumber },
    hasFindings: true,
  }))
  const answers = (resolved: boolean[]) => {
    const byPull = resolved.map((isResolved, at) => [
      `pull${at}`,
      threadsPage([threadNode({ isResolved })]).repository,
    ])
    return Object.fromEntries(byPull)
  }

  test('are asked for all pull requests at once, and only what changed is weighed', async () => {
    let answer = answers([false, false])
    github = fakeGithub({ ResolvedThreads: () => answer })
    const watch = createThreadWatch()
    await watch.look(pulls)
    await watch.look(pulls)
    expect(weighed()).toEqual([1, 2])
    answer = answers([false, true])
    await watch.look(pulls)
    expect(weighed()).toEqual([1, 2, 2])
    expect(github.to('ResolvedThreads')).toHaveLength(3)
    expect(github.to('ResolvedThreads')[0]).toEqual({
      owner0: 'acme',
      repo0: 'shop',
      pr0: 1,
      owner1: 'acme',
      repo1: 'shop',
      pr1: 2,
    })
  })

  test('of the others still count when GitHub knows one of the pull requests no more', async () => {
    let data = answers([false, false])
    github = fakeGithub({
      ResolvedThreads: () => {
        throw Object.assign(new Error('Could not resolve to a Repository'), { data })
      },
    })
    const watch = createThreadWatch()
    data.pull0 = null
    await watch.look(pulls)
    data = { ...answers([false, true]), pull0: null }
    await watch.look(pulls)
    expect(weighed()).toEqual([1, 2, 2])
  })

  test('are never asked for once GitHub sends them', async () => {
    spyOn(client, 'isSubscribed').mockReturnValue(true)
    const watch = createThreadWatch()
    await watch.look(pulls)
    await watch.look(pulls)
    expect(github.to('ResolvedThreads')).toEqual([])
    expect(weighed()).toEqual([1, 2])
  })
})
