import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import * as observability from '@code-whiskers/observability/server'
import {
  type CheckRerunEvent,
  CheckRerunEventSchema,
  findingTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { getReview } from '../../src/queries'
import { confirmEnding, rerunCheck } from '../../src/review'
import { CHECK_NAME } from '../../src/review/constants'
import { rewrite } from '../support/rewrite'
import { ruleOn } from '../support/rulings'
import {
  allDone,
  allReviews,
  blocker,
  change,
  checkOf,
  during,
  EVERY_ATTEMPT,
  failureComments,
  github,
  MODEL_KEY,
  model,
  openAndReview,
  opened,
  openPull,
  pushed,
  refuse,
  setWorkerKey,
  sha,
  statuses,
  studio,
  useFakeWorld,
  VERDICT_GOES_OUT,
} from './support'

useFakeWorld()

// What GitHub sends has no pull request in it when the branch lives in a fork.
const pressedRerun = (headSha: string, name = CHECK_NAME): CheckRerunEvent =>
  CheckRerunEventSchema.parse({
    action: 'rerequested',
    check_run: { name, head_sha: headSha },
    repository: { id: 900, full_name: 'acme/shop' },
  })

describe('a review that breaks', () => {
  const reported = spyOn(observability, 'reportError').mockReturnValue()
  beforeEach(() => void reported.mockClear())
  afterAll(() => reported.mockRestore())

  test('holds the merge, and says how to ask again', async () => {
    model.failures = EVERY_ATTEMPT
    await openAndReview()
    const [review] = await allReviews()
    expect(review).toMatchObject({ status: 'failed', verdict: null })
    // GitHub lets a merge through a required check that is `neutral`, `skipped` or `success`.
    expect(checkOf(sha('a'))).toMatchObject({
      status: 'completed',
      conclusion: 'action_required',
      detailsUrl: `https://studio.test/console/reviews/${review?.id}`,
      output: {
        title: 'Review failed, not a verdict',
        summary: expect.stringContaining('press Re-run'),
      },
    })
    expect(failureComments()).toHaveLength(1)
    expect(github.reviews).toEqual([])
    expect(reported).toHaveBeenCalledTimes(1)
  })

  test('says so in the end, where the check still tells how the review before it ended', async () => {
    model.failures = EVERY_ATTEMPT
    await openAndReview()
    rewrite(checkOf(sha('a')), { conclusion: 'cancelled' })
    await confirmEnding({ owner: 'acme', repo: 'shop', prNumber: 1 })
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'action_required' })
  })

  test('says so also when GitHub never told what is in the push', async () => {
    refuse(/GET .*\/pulls\/1$/, 502)
    await openAndReview()
    // Not in GitHub's own words, which may be a whole web page.
    const said = 'GitHub did not answer'
    expect(await allReviews()).toMatchObject([{ status: 'failed', summary: said }])
    expect(model.prompts).toEqual([])
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'action_required' })
    expect(checkOf(sha('a'))?.output?.summary).toStartWith(`${said}\n`)
    expect(failureComments().map(({ body }) => body)).toEqual([
      expect.stringContaining(`\n\n> ${said}\n\n`),
    ])
  })

  test('keeps nothing of what it had found when GitHub never took it', async () => {
    model.findings = [blocker('Money as floats')]
    refuse(VERDICT_GOES_OUT, 502)
    await openAndReview()
    const [review] = await allReviews()
    expect(review).toMatchObject({ status: 'failed', verdict: null, loopVerdict: null })
    expect((await getReview(review?.id ?? ''))?.findings).toEqual([])
    expect(model.prompts).toHaveLength(1)
  })

  test('comments once per push, however often it is asked for', async () => {
    model.failures = 2 * EVERY_ATTEMPT
    const pull = await openAndReview()
    expect(await rerunCheck(pressedRerun(sha('a')))).toMatchObject([{ state: 'started' }])
    await allDone()
    expect(await statuses()).toEqual(['a:failed', 'a:failed'])
    expect(failureComments()).toHaveLength(1)

    model.failures = EVERY_ATTEMPT
    await pushed(pull, sha('b'))
    await allDone()
    expect(failureComments()).toHaveLength(2)
  })

  test('on its own database says so in plain words, and is over', async () => {
    model.findings = [blocker('Refused')]
    await db.execute(sql`alter table finding add constraint refused check (title <> 'Refused')`)
    await openAndReview().finally(() =>
      db.execute(sql`alter table finding drop constraint refused`),
    )
    const said = 'the reviewer could not read or write its own database'
    expect(await allReviews()).toMatchObject([{ status: 'failed', summary: said }])
    expect(checkOf(sha('a'))?.output?.summary).toStartWith(`${said}\n`)
    expect(failureComments().map(({ body }) => body)).toEqual([
      expect.stringContaining(`\n\n> ${said}\n\n`),
    ])
  })

  test('is none where GitHub only refuses a line: the review holds its findings itself', async () => {
    model.findings = [blocker('Money in floats')]
    refuse(/POST .*\/pulls\/1\/reviews$/, 422, 1)
    await openAndReview()
    expect(await statuses()).toEqual(['a:completed'])
    expect(model.prompts).toHaveLength(1)
    expect(github.reviews).toMatchObject([
      { state: 'CHANGES_REQUESTED', body: expect.stringContaining('1 finding not on the diff') },
    ])
  })

  test('is not reported when a newer push had already replaced it', async () => {
    const pull = openPull()
    model.failures = EVERY_ATTEMPT - 1
    refuse(/\/pulls\/1\/reviews$/, 422, 1)
    await opened(pull)
    change(pull, { head: sha('b') })
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'b:completed'])
    expect(failureComments()).toEqual([])
  })

  test('is not reported either when that push came during its last call', async () => {
    const pull = openPull()
    refuse(VERDICT_GOES_OUT, 422, 1)
    during(VERDICT_GOES_OUT, () => pushed(pull, sha('b')))
    await opened(pull)
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'b:completed'])
    expect(failureComments()).toEqual([])
    expect(reported).not.toHaveBeenCalled()
  })
})

test('an answer that holds a character Postgres cannot store is stored all the same', async () => {
  const nul = 'splits at \0'
  model.findings = [{ ...blocker(nul), body: nul, suggestion: nul, doneWhen: nul }]
  await openAndReview()
  expect(await statuses()).toEqual(['a:completed'])
  expect(model.prompts).toHaveLength(1)
  const written = String.raw`splits at \u0000`
  expect(await db.select().from(findingTable)).toMatchObject([
    { title: written, body: written, suggestion: written, doneWhen: written },
  ])
})

test('so is its ruling on a blocker that the next push leaves open', async () => {
  model.findings = [blocker('Money as floats')]
  const pull = await openAndReview()
  model.findings = []
  model.rules = ruleOn('Money as floats', { reason: 'splits at \0' })
  await pushed(pull, sha('b'))
  await allDone()
  const [, second] = await allReviews()
  expect(second).toMatchObject({ headSha: sha('b'), status: 'completed' })
  expect(model.questions).toHaveLength(1)
  expect((await getReview(second?.id ?? ''))?.findings).toMatchObject([
    { recheck: 'open', recheckReason: String.raw`splits at \u0000` },
  ])
})

describe('studio, which keeps the key', () => {
  test('is waited for while it does not answer, and named when it stays away', async () => {
    studio.leave()
    await openAndReview()
    expect(github.calls.filter((call) => /GET .*\/pulls\/1$/.test(call))).toHaveLength(
      EVERY_ATTEMPT,
    )
    expect(model.prompts).toEqual([])
    expect(await allReviews()).toMatchObject([
      { status: 'failed', summary: expect.stringContaining('the console did not answer') },
    ])

    studio.comeBack()
    await rerunCheck(pressedRerun(sha('a')))
    await allDone()
    expect(await statuses()).toEqual(['a:failed', 'a:completed'])
  })

  test('is not needed by a worker that has a key of its own', async () => {
    studio.leave()
    setWorkerKey(MODEL_KEY)
    await openAndReview()
    expect(await statuses()).toEqual(['a:completed'])
  })

  test('is not blamed for a key that nobody ever set', async () => {
    studio.setKey(undefined)
    await openAndReview()
    expect(await allReviews()).toMatchObject([
      { status: 'failed', summary: expect.not.stringContaining('did not answer') },
    ])
  })

  test('is not blamed by a worker that never asks it', async () => {
    studio.disconnect()
    await openAndReview()
    expect(await allReviews()).toMatchObject([
      { status: 'failed', summary: expect.not.stringContaining('did not answer') },
    ])
  })
})

describe('Re-run on GitHub', () => {
  test('reads the whole diff again and replaces the verdict on the commit', async () => {
    model.findings = [blocker('Money as floats')]
    await openAndReview()
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'failure' })
    await rerunCheck(pressedRerun(sha('a')))
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'completed', round: 1 },
      { status: 'completed', round: 1, diffScope: 'full' },
    ])
    expect(github.checks).toHaveLength(2)
  })

  test('is ours only on our own check, and only on the newest commit', async () => {
    const pull = await openAndReview()
    expect(await rerunCheck(pressedRerun(sha('a'), 'ci / test'))).toEqual([])
    expect(await rerunCheck(pressedRerun(sha('f')))).toEqual([])
    change(pull, { head: sha('b') })
    expect(await rerunCheck(pressedRerun(sha('a')))).toEqual([])
    await allDone()
    expect(await statuses()).toEqual(['a:completed'])
  })

  test('of an older commit has the newest one read if that is how we learn of a new base', async () => {
    const pull = await openAndReview()
    await pushed(pull, sha('b'))
    await allDone()
    change(pull, { base: 'release' })
    expect(await rerunCheck(pressedRerun(sha('a')))).toMatchObject([{ state: 'started' }])
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:completed', 'b:completed'])
  })

  test('answers for a paused repository, and leaves a verdict that stands alone', async () => {
    model.failures = EVERY_ATTEMPT
    const pull = await openAndReview()
    studio.pause('acme/shop')
    expect(await rerunCheck(pressedRerun(sha('a')))).toMatchObject([{ state: 'paused' }])
    expect(checkOf(sha('a'))).toMatchObject({
      conclusion: 'cancelled',
      output: { summary: expect.stringContaining('Reviews are paused for this repository.') },
    })

    studio.resumeAll()
    await pushed(pull, sha('b'))
    await allDone()
    studio.pause('acme/shop')
    expect(await rerunCheck(pressedRerun(sha('b')))).toMatchObject([{ state: 'paused' }])
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'success' })
  })

  test('is delivered again when GitHub is down, and forgotten when it says no', async () => {
    await openAndReview()
    refuse(/GET .*\/pulls\/1$/, 503, 1)
    await expect(rerunCheck(pressedRerun(sha('a')))).rejects.toThrow()
    refuse(/GET .*\/pulls\/1$/, 403, 1)
    expect(await rerunCheck(pressedRerun(sha('a')))).toEqual([])
  })
})
