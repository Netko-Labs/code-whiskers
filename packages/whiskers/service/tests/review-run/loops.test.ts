import { expect, spyOn, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { startReviewLoops, stopReviews } from '../../src/review'
import { CHECK_NAME } from '../../src/review/constants'
import { FIRST_RECONCILE_DELAY_MS, LOST_AFTER_MS } from '../../src/review/run/constants'
import { allDone, checkOf, github, openPull, sha, statuses, until, useFakeWorld } from './support'

useFakeWorld()

const LONG_AGO = new Date(Date.now() - 2 * LOST_AFTER_MS)
const pushOf = { owner: 'acme', repo: 'shop', prNumber: 1, headSha: sha('a') }

test('a worker that starts takes up at once what the one before it left', async () => {
  openPull()
  await db.insert(reviewTable).values({ ...pushOf, status: 'running', heartbeatAt: LONG_AGO })
  startReviewLoops()
  await until('a verdict', () => github.reviews.length === 1)
  await allDone()
  await stopReviews()
  expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
})

test('a minute later it asks for lost webhooks and finishes checks that were left open', async () => {
  openPull({ head: sha('b') })
  await db.insert(reviewTable).values({ ...pushOf, status: 'superseded', completedAt: LONG_AGO })
  const queued = { status: 'queued', conclusion: null, detailsUrl: null, output: null }
  github.checks.push({ id: 1, name: CHECK_NAME, headSha: sha('a'), ...queued })
  const aMinuteLater: (() => void)[] = []
  const timers = spyOn(globalThis, 'setTimeout')
  timers.mockImplementation(((run: () => void, ms: number) => {
    if (ms === FIRST_RECONCILE_DELAY_MS) aMinuteLater.push(run)
  }) as typeof setTimeout)
  startReviewLoops()
  timers.mockRestore()

  for (const run of aMinuteLater) run()
  await until('the check to be finished', () => checkOf(sha('a'))?.status === 'completed')
  const isAsked = (route: string) => github.calls.some((call) => call.endsWith(route))
  await until('the webhooks', () => isAsked('/app/hook/deliveries'))
  await stopReviews()
})
