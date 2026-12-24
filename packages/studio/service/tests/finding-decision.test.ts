import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { triageState, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { recordTriageDecision, saveGithubSnapshot } from '../src/mutations'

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

beforeEach(async () => {
  studioEnvConfig.whiskers.internalToken = 'internal-test-token'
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
    const waits: number[] = []
    spyOn(Bun, 'sleep').mockImplementation(async (ms) => void waits.push(Number(ms)))
    const told = whiskers('down', 404, 200)
    expect(await recordTriageDecision('juan', { ...FINDING, status: 'dismissed' })).toBe(true)
    await settled()
    expect(told).toHaveLength(3)
    expect(waits).toEqual([5_000, 60_000])
  })

  test('is given up in the end', async () => {
    spyOn(Bun, 'sleep').mockResolvedValue(undefined)
    const told = whiskers('down')
    await recordTriageDecision('juan', { ...FINDING, status: 'dismissed' })
    await settled()
    expect(told).toHaveLength(3)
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
