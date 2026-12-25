import { describe, expect, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { receivePullRequest } from '../../src/review'
import { CHECK_NAME } from '../../src/review/constants'
import { closeLeftOpen } from '../../src/review/run/failure'
import {
  allDone,
  change,
  checkOf,
  eventOf,
  finishedCheckOf,
  github,
  model,
  modelAsked,
  openPull,
  refuse,
  rewriteCheck,
  sha,
  useFakeWorld,
} from './support'

useFakeWorld()

const MINUTE = 60_000
const OLDER = sha('a')
const summary = 'A newer push arrived before this one was reviewed.'
const later = (minutes: number) => Date.now() + minutes * MINUTE
const AFTERWARDS = new Date(later(1))

const stored = (row: Partial<typeof reviewTable.$inferInsert>) =>
  db.insert(reviewTable).values({
    owner: 'acme',
    repo: 'shop',
    prNumber: 1,
    headSha: OLDER,
    status: 'superseded',
    summary,
    completedAt: new Date(),
    ...row,
  })

/** A worker dropped the push and was gone before it could finish its check. */
async function leftOpen(): Promise<void> {
  openPull({ head: sha('b') })
  await stored({})
  github.checks.push({
    id: 90,
    name: CHECK_NAME,
    headSha: OLDER,
    status: 'queued',
    conclusion: null,
    detailsUrl: null,
    output: null,
  })
}

async function askedBy(work: Promise<void>): Promise<number> {
  const before = github.calls.length
  await work
  return github.calls.length - before
}

describe('the check of a push that a worker dropped as it stopped', () => {
  test('is finished by the next one, which then leaves the commit alone', async () => {
    await leftOpen()
    await closeLeftOpen(later(2))
    expect(github.checks).toMatchObject([
      { id: 90, status: 'completed', conclusion: 'cancelled', output: { summary } },
    ])
    expect(await askedBy(closeLeftOpen(later(7)))).toBe(0)
  })

  test('is left to that worker for a minute, and to nobody after a quarter of an hour', async () => {
    await leftOpen()
    expect(await askedBy(closeLeftOpen())).toBe(0)
    expect(await askedBy(closeLeftOpen(later(16)))).toBe(0)
    expect(checkOf(OLDER)?.status).toBe('queued')
  })

  test('is tried again at the next pass when GitHub stumbles', async () => {
    await leftOpen()
    refuse(/PATCH .*\/check-runs\/90$/, 502, 2)
    await closeLeftOpen(later(2))
    expect(checkOf(OLDER)?.status).toBe('queued')
    await closeLeftOpen(later(7))
    expect(checkOf(OLDER)?.status).toBe('completed')
  })

  test.each([
    ['that is to come', { status: 'pending', completedAt: null }],
    ['whose verdict GitHub has yet to take', { status: 'completed', completedAt: AFTERWARDS }],
  ] as const)('stays open for another review of the commit, %s', async (_, other) => {
    await leftOpen()
    await stored({ ...other, summary: null })
    await closeLeftOpen(later(2))
    expect(checkOf(OLDER)?.status).toBe('queued')
  })

  test('leaves the check of another pull request with that commit alone', async () => {
    await leftOpen()
    rewriteCheck(github.checks[0], { about: '2' })
    await closeLeftOpen(later(2))
    expect(checkOf(OLDER)?.status).toBe('queued')
  })

  test('is not made up where none is open', async () => {
    openPull({ head: sha('b') })
    await stored({})
    await closeLeftOpen(later(2))
    expect(github.checks).toEqual([])
  })

  test('is not looked for after a push this worker dropped and told GitHub about', async () => {
    const pull = openPull()
    const pushed = (head: string) =>
      receivePullRequest(eventOf(change(pull, { head }), 'synchronize'), 'push')
    model.hold()
    await receivePullRequest(eventOf(pull, 'opened'), 'push')
    await modelAsked(1)
    await pushed(sha('b'))
    await pushed(sha('c'))
    model.release()
    await allDone()
    expect(await finishedCheckOf(sha('b'))).toMatchObject({ conclusion: 'cancelled' })
    expect(await askedBy(closeLeftOpen(later(2)))).toBe(0)
  })
})
