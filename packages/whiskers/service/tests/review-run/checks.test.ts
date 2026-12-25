import { describe, expect, test } from 'bun:test'
import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { completeReview, dropOutdatedReviews } from '../../src/mutations'
import { applyDecision, receivePullRequest } from '../../src/review'
import { postCompletedCheckRun } from '../../src/review/check-run'
import { CHECK_NAME } from '../../src/review/constants'
import { sweepReviews } from '../../src/review/run/sweep'
import { rewrite } from '../support/rewrite'
import {
  A_LIST_READ_MS,
  allDone,
  allReviews,
  change,
  checkOf,
  conclusions,
  during,
  eventOf,
  type FakeCheck,
  finishedCheckOf,
  github,
  heard,
  model,
  modelAsked,
  opened,
  openPull,
  pushed,
  readPull,
  refuse,
  retargeted,
  sha,
  statuses,
  until,
  useFakeWorld,
  VERDICT_GOES_OUT,
} from './support'

useFakeWorld()

/** Another container opens a run for the commit: this one never learns its id. */
const openElsewhere = () =>
  github.checks.push({
    id: 90,
    name: CHECK_NAME,
    headSha: sha('a'),
    status: 'queued',
    conclusion: null,
    detailsUrl: null,
    output: null,
  })

/** Another container hears that the commit is to be read again. */
async function admitElsewhere(): Promise<void> {
  await db.insert(reviewTable).values({
    owner: 'acme',
    repo: 'shop',
    prNumber: 1,
    headSha: sha('a'),
    status: 'pending',
    diffScope: 'full',
    heartbeatAt: new Date(),
  })
  openElsewhere()
}

/** Other containers have taken every place, so what is asked for here waits. */
async function takeEveryPlace(): Promise<void> {
  await db.insert(reviewTable).values(
    [2, 3, 4].map((prNumber) => ({
      owner: 'acme',
      repo: 'shop',
      prNumber,
      headSha: sha(`${prNumber}`),
      status: 'running' as const,
      heartbeatAt: new Date(),
    })),
  )
}

/** Another container reads the commit and finishes the check this one opened. */
async function endElsewhere(conclusion: 'success' | 'failure'): Promise<void> {
  const review = (await allReviews()).findLast(({ prNumber }) => prNumber === 1)
  const verdict = conclusion === 'success' ? 'approve' : 'request_changes'
  await completeReview(review?.id ?? '', { status: 'completed', verdict, summary: '' })
  for (const check of github.checks) Object.assign(check, { status: 'completed', conclusion })
}

/** Another container hears of a newer push, and finds no check of the one before it. */
async function dropElsewhere(): Promise<void> {
  await db.update(pullRequestTable).set({ headSha: sha('b') })
  await dropOutdatedReviews({ owner: 'acme', repo: 'shop', prNumber: 1 })
}

describe('the check of a commit, with a second container beside this one', () => {
  test('is finished in all its runs: GitHub goes by the newest, whoever opened it', async () => {
    during(VERDICT_GOES_OUT, async () => openElsewhere())
    await opened(openPull())
    await allDone()
    expect(conclusions()).toEqual(['success', 'success'])
  })

  test('stays open for a review the other one hears of while this one finishes', async () => {
    during(/GET .*\/check-runs$/, async () => {
      await admitElsewhere()
      model.hold()
    })
    await opened(openPull())
    await modelAsked(2)
    expect(conclusions()).toEqual([null, null])

    model.release()
    await allDone()
    expect(conclusions()).toEqual(['success', 'success'])
  })

  test('is open again while a second reading waits, though the other one finished it', async () => {
    await takeEveryPlace()
    const pull = openPull()
    await opened(pull)
    await until('the check to be queued', () => github.checks.length === 1)
    await endElsewhere('success')

    await retargeted(pull)
    await until('a check for the second reading', () => github.checks.length === 2)
    expect(checkOf(sha('a'))).toMatchObject({ status: 'queued', conclusion: null })
  })

  test('is finished also when the other one dropped the push before GitHub had the check', async () => {
    await takeEveryPlace()
    during(/POST .*\/check-runs$/, dropElsewhere)
    await opened(openPull())
    await until('the check to be finished', () => checkOf(sha('a'))?.status === 'completed')
    expect(conclusions()).toEqual(['cancelled'])
  })

  test('has its older run finished too, when somebody decides something about it', async () => {
    await readPull(openPull())
    const [said] = github.checks
    openElsewhere()
    github.checks.push({ ...structuredClone(said as FakeCheck), id: 91 })
    await applyDecision({ owner: 'acme', repo: 'shop', prNumber: 1 })
    expect(conclusions()).toEqual(['success', 'success', 'success', 'success'])
  })

  test('keeps what the last review found, when an older verdict gets through to GitHub late', async () => {
    refuse(/PATCH .*\/check-runs\/1$/, 502)
    await opened(openPull())
    await allDone()
    await admitElsewhere()
    await endElsewhere('failure')

    github.refusals.length = 0
    await sweepReviews()
    expect(conclusions()).toEqual(['failure', 'failure'])
  })
})

describe('the last word on a review', () => {
  const said = (conclusion: 'success' | 'failure') => ({
    conclusion,
    output: { title: conclusion, summary: '', annotations: [] },
  })
  const reviewOf = async (number: number) => {
    const review = (await allReviews()).find(({ prNumber }) => prNumber === number)
    if (!review) throw new Error(`no review of ${number}`)
    return { ref: { owner: 'acme', repo: 'shop', prNumber: number }, review }
  }

  test.each([
    ['', false],
    [', also when GitHub refused the one that waits', true],
  ])('leads to its review from the start, and after a decision%s', async (_, isLate) => {
    if (isLate) refuse(/POST .*\/check-runs$/, 502, 1)
    model.hold()
    await opened(openPull())
    await modelAsked(1)
    const { ref, review } = await reviewOf(1)
    const detailsUrl = `https://studio.test/console/reviews/${review.id}`
    expect(checkOf(sha('a'))).toMatchObject({ status: 'in_progress', detailsUrl })
    model.release()
    await allDone()
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success', detailsUrl })
    rewrite(checkOf(sha('a')), { conclusion: 'failure', detailsUrl: null })
    await applyDecision(ref)
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success', detailsUrl })
  })

  test('comes last, however long GitHub takes over the one before', async () => {
    await opened(openPull())
    await allDone()
    const { ref, review } = await reviewOf(1)
    const slow = Promise.withResolvers<void>()
    during(/POST .*\/check-runs$/, () => slow.promise)
    const first = postCompletedCheckRun(ref, review, said('failure'))
    const second = postCompletedCheckRun(ref, review, said('success'))
    await until('the first to be on its way', () => github.coincidences.length === 0)
    slow.resolve()
    await Promise.all([first, second])
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success' })
  })

  test('is not taken back by an older one that is offered again meanwhile', async () => {
    const refused = /PATCH .*\/check-runs\/\d$/
    refuse(refused, 502)
    for (const number of [1, 2]) {
      await receivePullRequest(
        eventOf(openPull({ number, head: sha(`${number}`) }), 'opened'),
        'push',
      )
    }
    await allDone()
    github.refusals.length = 0

    const { ref, review } = await reviewOf(2)
    during(refused, () => postCompletedCheckRun(ref, review, said('failure')))
    await sweepReviews()
    expect(checkOf(sha('1'))).toMatchObject({ conclusion: 'success' })
    expect(checkOf(sha('2'))).toMatchObject({ conclusion: 'failure' })
  })
})

describe('the check of a push that waits', () => {
  test('is finished though two reviews of it end while GitHub is still opening it', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    const slow = Promise.withResolvers<void>()
    during(/POST .*\/check-runs$/, () => slow.promise)
    // The first review hears of both itself, before their webhooks come.
    change(pull, { base: 'release', state: 'closed' })
    model.release()
    await until('the first to stop', async () => (await statuses())[0] === 'a:superseded')
    await heard(pull, 'closed')
    await until('the second to be dropped', async () => (await statuses())[1] === 'a:superseded')
    await Bun.sleep(A_LIST_READ_MS)
    slow.resolve()
    await until('both checks', () => github.checks.length === 2)
    await until('both to be finished', () => !conclusions().includes(null))
    expect(conclusions()).toEqual(['cancelled', 'cancelled'])
  })

  test('is finished once, also when the next push comes before GitHub had it', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    during(/POST .*\/check-runs$/, () => pushed(pull, sha('c')))
    await pushed(pull, sha('b'))
    model.release()
    await allDone()
    await finishedCheckOf(sha('b'))
    const ends = github.checkHistory
      .flat()
      .filter(({ headSha, conclusion }) => headSha === sha('b') && conclusion)
    expect(ends).toHaveLength(1)
    expect(conclusions().toSorted()).toEqual(['cancelled', 'cancelled', 'success'])
  })
})
