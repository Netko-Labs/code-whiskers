import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import * as realtime from '../../src/realtime/announce'
import {
  answerMergeQueue,
  applyDecision,
  confirmEnding,
  requestReview,
  rerunCheck,
  retryCheckRuns,
} from '../../src/review'
import { LOST_AFTER_MS } from '../../src/review/run/constants'
import { sweepReviews } from '../../src/review/run/sweep'
import {
  ASKS_FOR_RULES,
  allQuiet,
  allReviews,
  checkOf,
  conclusions,
  during,
  EVERY_ATTEMPT,
  type FakePull,
  failureComments,
  failureOf,
  finishedCheckOf,
  github,
  hangUpAtOnce,
  heard,
  model,
  modelAsked,
  openAndReview,
  opened,
  openPull,
  pushed,
  REF,
  readPull,
  refuse,
  reopened,
  rules,
  sha,
  shownOn,
  statuses,
  studio,
  UNREAD,
  useFakeWorld,
} from './support'

const SHOP = 'acme/shop'

const pressed = (headSha: string, about = '1') =>
  rerunCheck({
    action: 'rerequested',
    repository: { id: 900, full_name: SHOP },
    check_run: { name: 'code-whiskers review', head_sha: headSha, external_id: about },
  })
const reviewsOnGithub = () => github.reviews.map(({ state }) => state)
/** The merge queue asks for the check on a commit it built for the pull request. */
const queued = (headSha: string) =>
  answerMergeQueue({
    action: 'checks_requested',
    merge_group: {
      head_ref: `refs/heads/gh-readonly-queue/main/pr-1-${sha('0')}`,
      head_sha: headSha,
    },
    repository: { id: 900, full_name: SHOP },
  })

useFakeWorld()

let pull: FakePull
beforeEach(() => {
  pull = openPull()
  rules.ruleset.add('main')
})
afterEach(() => mock.restore())

describe('a review that was on its way when somebody paused', () => {
  test('ends as unread where the check is required, and posts nothing', async () => {
    studio.allow(1)
    model.findings = []
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await opened(openPull({ number: 2, head: sha('b') }))
    studio.pause(SHOP)
    model.release()
    await allQuiet()
    expect(await statuses()).toEqual(['a:superseded', 'b:superseded'])
    for (const head of [sha('a'), sha('b')]) expect(checkOf(head)).toMatchObject(UNREAD)
    expect(reviewsOnGithub()).toEqual([])
    expect(model.prompts).toHaveLength(1)
  })

  test('says nothing of having failed, when that was its last attempt', async () => {
    model.failures = EVERY_ATTEMPT
    let fail = model.hold()
    await opened(pull)
    for (let attempt = 1; attempt < EVERY_ATTEMPT; attempt += 1) {
      await modelAsked(attempt)
      const failNext = model.hold()
      fail()
      fail = failNext
    }
    await modelAsked(EVERY_ATTEMPT)
    studio.pause(SHOP)
    fail()
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
    expect(await statuses()).toEqual(['a:superseded'])
    expect(failureComments()).toEqual([])
  })

  test('ends as before where it is not', async () => {
    rules.ruleset.clear()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    studio.pause(SHOP)
    model.release()
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'cancelled' })
    expect(reviewsOnGithub()).toEqual([])
  })

  test('hides no check that another pull request with the commit waits for', async () => {
    studio.allow(1)
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await opened(openPull({ number: 2, base: 'release' }))
    studio.pause(SHOP)
    model.release()
    await allQuiet()
    for (const word of shownOn(sha('a'))) expect(word).toEndWith('neutral')
    await pressed(sha('a'), '2')
    await allQuiet()
    for (const word of shownOn(sha('a'))) expect(word).toEndWith('neutral')
  })

  test('approves nothing either when it was read, and its worker is gone', async () => {
    await heard(pull, 'opened')
    await db.insert(reviewTable).values({
      ...REF,
      headSha: sha('a'),
      status: 'running',
      loopVerdict: 'mergeable',
      verdict: 'approve',
      round: 1,
      heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS),
    })
    studio.pause(SHOP)
    await sweepReviews()
    await allQuiet()
    expect(await statuses()).toEqual(['a:superseded'])
    expect(await finishedCheckOf(sha('a'))).toMatchObject(UNREAD)
    expect(reviewsOnGithub()).toEqual([])
  })

  test.each([
    ['held its commit', ['Rounds twice'], 'cancelled', 'did not clear it for a merge', 'failure'],
    ['cleared it', [], 'neutral', 'cleared this commit, and nobody read it again', 'neutral'],
  ])('minds the review before it that %s', async (_, titles, check, word, inQueue) => {
    await readPull(pull, ...titles)
    model.hold()
    await requestReview(REF)
    await modelAsked(2)
    studio.pause(SHOP)
    model.release()
    await allQuiet()
    expect(await statuses()).toEqual(['a:completed', 'a:superseded'])
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: check })
    await pressed(sha('a'))
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: check })
    expect(checkOf(sha('a'))?.output?.summary).toContain(word)
    studio.resumeAll()
    expect(String(await queued(sha('e')))).toBe(inQueue)
    expect(checkOf(sha('e'))?.output?.summary).not.toContain('Nobody read')
  })

  test('is offered again until GitHub says whether the branch requires the check', async () => {
    model.hold()
    await opened(pull)
    await modelAsked(1)
    studio.pause(SHOP)
    refuse(ASKS_FOR_RULES, 503, 1)
    model.release()
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject({ status: 'in_progress' })
    await retryCheckRuns()
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
  })
})

describe('Re-run on the check of a paused repository', () => {
  test('opens the branch after a review that broke', async () => {
    model.failures = EVERY_ATTEMPT
    await openAndReview()
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'action_required' })
    studio.pause(SHOP)
    const announce = spyOn(realtime, 'announce').mockImplementation(() => {})
    expect(await pressed(sha('a'))).toMatchObject([{ state: 'paused' }])
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
    expect(announce).toHaveBeenCalledWith('reviews')
  })

  test('is asked for again if GitHub does not say in time what the branch requires', async () => {
    model.failures = EVERY_ATTEMPT
    await openAndReview()
    studio.pause(SHOP)
    const answer = Promise.withResolvers<void>()
    during(ASKS_FOR_RULES, () => answer.promise)
    const clock = hangUpAtOnce()
    expect(await failureOf(pressed(sha('a')))).toContain('no answer from GitHub')
    clock.mockRestore()
    answer.resolve()
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
  })

  test.each([
    ['green', [], 'success'],
    ['red', ['Rounds twice'], 'failure'],
  ])('leaves a %s verdict alone', async (_, titles, conclusion) => {
    await readPull(pull, ...titles)
    studio.pause(SHOP)
    expect(await pressed(sha('a'))).toMatchObject([{ state: 'paused' }])
    await allQuiet()
    expect(conclusions()).toEqual([conclusion])
    expect(await statuses()).toEqual(['a:completed'])
  })
})

describe('an answer to a red verdict while reviews are paused', () => {
  test.each([
    ['settles it at once', () => applyDecision(REF)],
    ['settles it when the pull request is opened again', () => reopened(pull)],
  ])('%s, and approves nothing', async (_, hear) => {
    await readPull(pull, 'Rounds twice')
    expect(reviewsOnGithub()).toEqual(['CHANGES_REQUESTED'])
    studio.pause(SHOP)
    studio.dismiss('Rounds twice')
    await hear()
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success' })
    expect(reviewsOnGithub()).toEqual(['DISMISSED'])
  })
})

describe('once reviews are resumed', () => {
  beforeEach(async () => {
    studio.pause(SHOP)
    await opened(pull)
    studio.resumeAll()
  })

  test('the check of a commit from the pause stays as it is, in a merge queue too', async () => {
    rules.ruleset.clear()
    await confirmEnding(REF)
    expect(conclusions()).toEqual(['neutral'])
    expect(await queued(sha('e'))).toBe('neutral')
    expect(checkOf(sha('e'))?.output?.summary).toContain('reviews were paused when it was due')
  })

  test('no check comes to pass because the branch requires it since', async () => {
    rules.ruleset.clear()
    model.hold()
    await pushed(pull, sha('b'))
    await modelAsked(1)
    studio.pause(SHOP)
    model.release()
    await allQuiet()
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'cancelled' })
    studio.resumeAll()
    rules.ruleset.add('main')
    await confirmEnding(REF)
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'cancelled' })
  })

  test.each([
    ['Re-run', () => pressed(sha('a'))],
    ['whoever asks for a review', () => requestReview(REF)],
    ['the next push', () => pushed(pull, sha('b'))],
  ])('%s has it read', async (_, ask) => {
    await ask()
    await allQuiet()
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed' })
    expect(checkOf(pull.head)).toMatchObject({ conclusion: 'success' })
    expect(reviewsOnGithub()).toEqual(['APPROVED'])
  })
})
