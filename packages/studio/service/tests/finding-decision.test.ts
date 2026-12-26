import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { triageState, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { dismissFinding, recordTriageDecision, saveGithubSnapshot } from '../src/mutations'
import { realtimeBus } from '../src/realtime'
import { connectWhiskers } from './support'

const FINDING = {
  scope: 'netko/api',
  itemKind: 'finding' as const,
  itemRef: 'src/cart.ts:Totals: the last item is skipped',
}
const TOLD = {
  repo: 'netko/api',
  file: 'src/cart.ts',
  title: 'Totals: the last item is skipped',
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 5))

/** The waits between attempts pass at once. `held` are those a studio that stops would sit out. */
function passWaits() {
  const passed = { waits: [] as number[], held: 0 }
  const wait = globalThis.setTimeout
  const passing = (run: () => void, ms = 0, ...own: unknown[]) => {
    if (ms < 1_000 || own.length > 0) return wait(run, ms, ...own)
    passed.waits.push(ms)
    passed.held += 1
    queueMicrotask(run)
    const unref = () => {
      passed.held -= 1
    }
    return { unref }
  }
  spyOn(globalThis, 'setTimeout').mockImplementation(passing as unknown as typeof setTimeout)
  return passed
}

/** Whiskers, answering each call with the next of `answers` and then with the last. */
function whiskers(...answers: (number | 'silent' | 'down')[]) {
  const told: unknown[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: URL, init: RequestInit) => {
    told.push({ path: url.pathname, body: JSON.parse(String(init.body)) })
    const answer = answers.length > 1 ? answers.shift() : answers[0]
    if (answer === 'silent') return await new Promise(() => {})
    if (answer === 'down') throw new Error('ECONNREFUSED')
    return Response.json({ ok: answer === 200 }, { status: answer })
  }) as unknown as typeof fetch)
  return told
}

connectWhiskers()
beforeEach(async () => {
  await emptyTestDatabase(db)
  await db
    .insert(user)
    .values({ id: 'juan', name: 'juan', email: 'juan@netko.test', githubLogin: 'juan' })
  await saveGithubSnapshot('juan', {
    organizations: [
      { installationId: 1, accountId: 900, login: 'netko', accountType: 'Organization' },
    ],
    repositories: [{ id: 10, installationId: 1, owner: 'netko', name: 'api' }],
    installed: [{ installationId: 1, repositoryIds: [10] }],
    unreadInstallationIds: [],
  })
})
afterEach(() => mock.restore())

describe('dismissing a finding in the console', () => {
  test.each(['dismissed', 'open'] as const)('whiskers hears it is %s', async (status) => {
    const told = whiskers(200)
    expect(await recordTriageDecision('juan', { ...FINDING, status })).toBe(true)
    await settled()
    expect(told).toEqual([{ path: '/internal/reviews/recompute', body: TOLD }])
  })

  test('is done when it is stored, however long whiskers takes', async () => {
    const told = whiskers('silent')
    expect(await recordTriageDecision('juan', { ...FINDING, status: 'dismissed' })).toBe(true)
    expect(await db.select({ status: triageState.status }).from(triageState)).toEqual([
      { status: 'dismissed' },
    ])
    expect(told).toHaveLength(1)
  })

  test('is told again to a worker that was away, and never fails the click', async () => {
    const passed = passWaits()
    const told = whiskers('down', 404, 200)
    expect(await recordTriageDecision('juan', { ...FINDING, status: 'dismissed' })).toBe(true)
    await settled()
    expect(told).toHaveLength(3)
    expect(passed).toEqual({ waits: [5_000, 60_000], held: 0 })
  })

  test('is given up in the end', async () => {
    passWaits()
    const told = whiskers('down')
    await recordTriageDecision('juan', { ...FINDING, status: 'dismissed' })
    await settled()
    expect(told).toHaveLength(3)
  })
})

describe('an open console reads decisions again', () => {
  const topics: string[] = []
  let stop = () => {}
  beforeEach(() => {
    topics.length = 0
    stop = realtimeBus.subscribe((published) => topics.push(...published))
  })
  afterEach(() => stop())

  test('after one made in another console', async () => {
    whiskers(200)
    await recordTriageDecision('juan', { ...FINDING, status: 'dismissed' })
    expect(topics).toEqual(['reviews', 'triage'])
  })

  test('after one made on GitHub, not after one that was not kept', async () => {
    const dismissal = { ...TOLD, note: 'ignored on GitHub by @ana: reacted 👎' }
    expect(await dismissFinding({ ...dismissal, repo: 'other/repo' })).toBeNull()
    expect(topics).toEqual([])
    expect(await dismissFinding(dismissal)).toEqual({ noteId: null })
    expect(topics).toEqual(['reviews', 'triage'])
  })
})

test('whiskers hears nothing of other decisions, nor of a repository the user cannot see', async () => {
  const told = whiskers(200)
  const status = 'dismissed'
  expect(await recordTriageDecision('juan', { ...FINDING, itemKind: 'review', status })).toBe(true)
  expect(await recordTriageDecision('juan', { ...FINDING, scope: 'other/repo', status })).toBe(
    false,
  )
  await settled()
  expect(told).toEqual([])
})
