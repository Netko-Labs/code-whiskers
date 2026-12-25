import { beforeEach, describe, expect, test } from 'bun:test'
import { CheckRerunEventSchema, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, receivePullRequest, requestReview, rerunCheck } from '../../src/review'
import { CHECK_NAME } from '../../src/review/constants'
import { serveQueue } from '../../src/review/run/queue'
import {
  allDone,
  allReviews,
  blocker,
  checkOf,
  during,
  eventOf,
  type FakeCheck,
  type FakePull,
  github,
  model,
  modelAsked,
  openPull,
  readPull,
  rewriteCheck,
  sha,
  shownOn,
  statuses,
  until,
  useFakeWorld,
} from './support'

/** Enough for a review and its two retries. */
const EVERY_ATTEMPT = 3
const ABOUT_2 = 'This is about #2.'
/** Longer than it takes to ask which checks are open. */
const A_LIST_READ_MS = 50
/** By then the end of a run is another second, unless GitHub was told when it was. */
const LONGER_THAN_A_SECOND_MS = 1_100
const LONG_AGO = Math.floor(Date.now() / 1_000) - 3_600
const A_PAGE_AND_MORE = 120
/** GitHub refuses the check when it has more characters. */
const LONGEST_SUMMARY = 65_535
const REPO = { owner: 'acme', repo: 'shop' }

useFakeWorld()

/** One branch, offered to `main` as #1 and to `release` as #2. */
let one: FakePull
let two: FakePull

beforeEach(() => {
  one = openPull({ number: 1 })
  two = openPull({ number: 2, base: 'release' })
})

const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')
const conclusions = () => github.checks.map(({ conclusion }) => conclusion)
const asked = (call: RegExp) => github.calls.filter((made) => call.test(made)).length
const weighed = (prNumber: number) => applyDecision({ ...REPO, prNumber })
const shown = () => checkOf(sha('a'))
const isEnded = async (number: number) =>
  (await allReviews()).some(({ prNumber, status }) => prNumber === number && status === 'completed')

describe('a commit that is the head of two pull requests', () => {
  test('is not green while one of them is unread, whose check is the newer one', async () => {
    during(/POST .*\/pulls\/1\/reviews$/, async () => {
      model.hold()
      await opened(two)
      await modelAsked(2)
    })
    await opened(one)
    await until('the verdict on #1', () => isEnded(1))
    expect(shown()).toMatchObject({ about: '2', conclusion: null })

    model.release()
    await allDone()
    expect(conclusions()).not.toContain(null)
    expect(shown()).toMatchObject({ conclusion: 'success' })
  })

  test('nor when its check is the older one', async () => {
    const readTwo = model.hold()
    model.findings = [blocker('Rounds twice')]
    await opened(two)
    await modelAsked(1)
    model.hold()()
    model.findings = []
    await opened(one)
    await until('the verdict on #1', () => isEnded(1))
    expect(shown()).toMatchObject({
      about: '2',
      conclusion: null,
      output: { title: '#2 is to be reviewed first' },
    })

    readTwo()
    await allDone()
    expect(conclusions()).not.toContain(null)
    expect(shown()).toMatchObject({ about: '2', conclusion: 'failure' })
  })

  test('is finished though both reviews end at once', async () => {
    const readTwo = model.hold()
    await opened(two)
    await modelAsked(1)
    model.hold()()
    // The first check that is opened now is that of #1, the next one says #2 again.
    during(/POST .*\/check-runs$/, async () => undefined)
    during(/POST .*\/check-runs$/, async () => {
      readTwo()
      await until('the review of #2 to be posted', () => asked(/POST .*\/pulls\/2\/reviews$/) > 0)
      await Bun.sleep(A_LIST_READ_MS)
    })
    await opened(one)
    await allDone()
    expect(github.coincidences).toEqual([])
    expect(conclusions()).not.toContain(null)
  })

  test('says what blocks one of them after a verdict that clears the other', async () => {
    await readPull(two, 'Rounds twice')
    const said = shown()
    const before = asked(/\/pulls\/2/)
    await readPull(one)
    expect(asked(/\/pulls\/2/)).toBe(before)
    expect(shown()).toMatchObject({
      about: '2',
      conclusion: 'failure',
      output: {
        title: said?.output?.title,
        text: said?.output?.text,
        summary: expect.stringMatching(new RegExp(`^${ABOUT_2}[^]*Rounds twice`)),
      },
    })
  })

  test('says it also when more runs were made since than fit on one page', async () => {
    await readPull(two, 'Rounds twice')
    const done = { status: 'completed', conclusion: 'failure', detailsUrl: null, output: null }
    for (let id = 2; id <= A_PAGE_AND_MORE; id++) {
      github.checks.push({ id, name: CHECK_NAME, headSha: sha('a'), about: '1', ...done })
    }
    await readPull(one)
    expect(shown()).toMatchObject({ about: '2', conclusion: 'failure' })
  })

  test('names the other pull request once, however often it is said again', async () => {
    await readPull(two, 'Rounds twice')
    await readPull(one)
    await requestReview({ ...REPO, prNumber: 1 })
    await allDone()
    expect(github.checks.map(({ about }) => about)).toEqual(['2', '1', '2', '1', '2'])
    expect(shown()?.output?.summary.split(ABOUT_2)).toHaveLength(2)
  })

  test('hears nothing of a decision that changes nothing', async () => {
    await readPull(two, 'Rounds twice')
    await readPull(one)
    expect(await weighed(1)).toMatchObject({ state: 'unchanged' })
    expect(await weighed(2)).toMatchObject({ state: 'unchanged' })
    expect(github.checks.map(({ about }) => about)).toEqual(['2', '1', '2'])
  })

  test('nor of one that somebody makes while the other pull request is read', async () => {
    await readPull(one)
    model.hold()
    await opened(two)
    await modelAsked(2)
    expect(await weighed(1)).toMatchObject({ state: 'unchanged' })
    expect(github.checks.map(({ about }) => about)).toEqual(['1', '2'])
    model.release()
  })

  test('has an older check of one finished, that was left open, while the other is read', async () => {
    await readPull(one)
    github.checks.push({ ...structuredClone(shown() as FakeCheck), id: 2 })
    rewriteCheck(github.checks[0], { status: 'queued', conclusion: null, endedAt: null })
    model.hold()
    await opened(two)
    await modelAsked(2)
    await weighed(1)
    expect(github.checks[0]?.conclusion).toBe('success')
    model.release()
  })

  test('is blocked also for whoever goes by the check that started or ended last', async () => {
    await readPull(two, 'Rounds twice')
    rewriteCheck(shown(), { startedAt: LONG_AGO, endedAt: LONG_AGO })
    during(/PATCH .*\/check-runs\/\d+$/, async () => undefined)
    during(/PATCH .*\/check-runs\/\d+$/, () => Bun.sleep(LONGER_THAN_A_SECOND_MS))
    await readPull(one)
    const [, clear, said] = github.checks
    expect(clear).toMatchObject({ about: '1', conclusion: 'success' })
    expect(said).toMatchObject({ about: '2', conclusion: 'failure' })
    expect(Number(clear?.endedAt)).toBeGreaterThanOrEqual(Number(clear?.startedAt))
    expect(Number(said?.startedAt)).toBeGreaterThan(Number(clear?.startedAt))
    expect(Number(said?.endedAt)).toBeGreaterThan(Number(clear?.endedAt))
  })

  test('keeps within what GitHub takes when a long review is said again', async () => {
    await readPull(two, 'Rounds twice')
    rewriteCheck(shown(), { output: { title: 'Long', summary: 'x'.repeat(LONGEST_SUMMARY) } })
    await readPull(one)
    expect(shown()).toMatchObject({ about: '2', conclusion: 'failure' })
    expect(shown()?.output?.summary).toHaveLength(LONGEST_SUMMARY)
  })

  test('is not green after the review of one of them broke, until it was read', async () => {
    model.failures = EVERY_ATTEMPT
    await readPull(two)
    const detailsUrl = shown()?.detailsUrl
    await readPull(one)
    expect(await statuses()).toEqual(['a:failed', 'a:completed'])
    expect(shown()).toMatchObject({ about: '2', conclusion: 'action_required', detailsUrl })

    await requestReview({ ...REPO, prNumber: 2 })
    await allDone()
    expect(shown()).toMatchObject({ about: '2', conclusion: 'success' })
    const opened = github.checks.length
    await requestReview({ ...REPO, prNumber: 1 })
    await allDone()
    expect(github.checks).toHaveLength(opened + 1)
    expect(shown()).toMatchObject({ about: '1', conclusion: 'success' })
  })

  test('waits for one whose check GitHub gave up on, as it does after two weeks', async () => {
    await readPull(two)
    rewriteCheck(shown(), { conclusion: 'stale' })
    await readPull(one)
    expect(shown()).toMatchObject({ about: '2', status: 'queued', conclusion: null })
  })

  test('says why the last one read is blocked, where both are', async () => {
    await readPull(two, 'Rounds twice')
    await readPull(one, 'Skips the last item')
    expect(shown()).toMatchObject({ about: '1', conclusion: 'failure' })
    expect(github.checks).toHaveLength(2)
  })

  test('needs no third check when both are read at once and blocked', async () => {
    const readBoth = model.hold()
    model.findings = [blocker('Rounds twice')]
    await opened(one)
    await opened(two)
    await modelAsked(2)
    readBoth()
    await allDone()
    expect(conclusions()).toEqual(['failure', 'failure'])
  })

  test('is blocked though another worker cleared the other one in the meantime', async () => {
    await readPull(two)
    const readOne = model.hold()
    model.findings = [blocker('Rounds twice')]
    await opened(one)
    await modelAsked(2)
    const clear = {
      id: 3,
      name: CHECK_NAME,
      about: '2',
      status: 'completed',
      conclusion: 'success',
    }
    github.checks.push({
      ...clear,
      headSha: sha('a'),
      endedAt: LONG_AGO,
      detailsUrl: null,
      output: null,
    })
    readOne()
    await allDone()
    expect(conclusions()).not.toContain(null)
    expect(shownOn(sha('a'))).toEqual(['#1 failure'])
  })

  test('has a check for each, also for a review another worker took in', async () => {
    const readBoth = model.hold()
    await opened(one)
    await modelAsked(1)
    const push = { ...REPO, prNumber: 2, headSha: sha('a'), heartbeatAt: new Date() }
    await db.insert(reviewTable).values({ ...push, status: 'pending' })
    await serveQueue()
    await modelAsked(2)
    expect(github.checks.map(({ about }) => about)).toEqual(['1', '2'])
    readBoth()
  })

  test('has the one reviewed again whose check it shows', async () => {
    await readPull(two, 'Rounds twice')
    await readPull(one)
    const { about, headSha } = shown() ?? {}
    const pressed = CheckRerunEventSchema.parse({
      action: 'rerequested',
      check_run: { name: CHECK_NAME, head_sha: headSha, external_id: about },
      repository: { id: 900, full_name: 'acme/shop' },
    })
    expect(await rerunCheck(pressed)).toMatchObject({ state: 'started' })
    await allDone()
    expect((await allReviews()).map(({ prNumber }) => prNumber)).toEqual([2, 1, 2])
    expect(shown()?.output?.title).toBe('Needs changes — round 1 · 1 high')
  })
})
