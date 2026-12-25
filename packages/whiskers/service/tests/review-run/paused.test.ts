import { afterEach, beforeEach, describe, expect, mock, setSystemTime, test } from 'bun:test'
import { receivePullRequest, requestReview } from '../../src/review'
import { GITHUB_ANSWER_MS } from '../../src/review/constants'
import {
  ASKS_FOR_RULES,
  allQuiet,
  allReviews,
  change,
  checkOf,
  conclusions,
  during,
  eventOf,
  type FakePull,
  failureOf,
  github,
  hangUpAtOnce,
  model,
  modelAsked,
  opened,
  openPull,
  pushed,
  REF,
  readinessOf,
  readPull,
  refuse,
  reopened,
  retargeted,
  rules,
  sha,
  shownOn,
  statuses,
  studio,
  UNREAD,
  useFakeWorld,
} from './support'

const SHOP = 'acme/shop'

const undrafted = (pull: FakePull) =>
  receivePullRequest(eventOf(change(pull, { isDraft: false }), 'ready_for_review'), 'push')
const reviewsOnGithub = () => github.reviews.map(({ state }) => state)

useFakeWorld()

let pull: FakePull
beforeEach(() => {
  pull = openPull()
  rules.ruleset.add('main')
})
afterEach(() => {
  mock.restore()
  setSystemTime()
})

describe('a branch that requires the check is not locked by a pause', () => {
  beforeEach(() => {
    studio.pause(SHOP)
  })

  test.each([
    ['opened', () => opened(pull)],
    ['no longer a draft', () => undrafted(pull)],
    ['reopened', () => reopened(pull)],
    ['pushed to', () => pushed(pull, sha('a'))],
  ])('a pull request %s: its check passes at once and says nobody read it', async (_, news) => {
    expect(await news()).toBeUndefined()
    expect(checkOf(sha('a'))).toMatchObject({ about: '1', ...UNREAD })
    await allQuiet()
    expect(await statuses()).toEqual(['a:superseded'])
    expect(github.checks).toHaveLength(1)
    expect(model.prompts).toEqual([])
    expect([github.reviews, github.comments]).toEqual([[], []])
  })

  test('a push after a verdict passes as well, and clears no merge for an agent', async () => {
    studio.resumeAll()
    await readPull(pull)
    expect(await readinessOf(pull)).toMatchObject({ isReady: true })
    studio.pause(SHOP)
    await pushed(pull, sha('b'))
    expect(checkOf(sha('b'))).toMatchObject(UNREAD)
    expect(await readinessOf(pull)).toMatchObject({ isReady: false, isCurrentHead: false })
    await allQuiet()
    expect(reviewsOnGithub()).toEqual(['APPROVED'])
  })

  test('and the merge brief is out of date for as long as nobody read the newest commit', async () => {
    const brief = () => github.comments.map(({ body }) => body).join()
    studio.resumeAll()
    await readPull(pull)
    expect(brief()).toStartWith('## Merge brief — Ready to merge')
    studio.pause(SHOP)
    await pushed(pull, sha('b'))
    await allQuiet()
    expect(brief()).toStartWith('## Merge brief — Out of date')
    expect(brief()).toContain(`nobody read \`${sha('b').slice(0, 7)}\``)
    await pushed(pull, sha('a'))
    await allQuiet()
    expect(brief()).toStartWith('## Merge brief — Ready to merge')
  })

  test('also where the older kind of protection asks for it, and there are no rulesets', async () => {
    rules.protection.add('main')
    refuse(ASKS_FOR_RULES, 404)
    await opened(pull)
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
  })

  test('one that does not require it gets nothing, until the pull request goes into one', async () => {
    rules.ruleset.clear()
    rules.ruleset.add('release')
    await opened(pull)
    await allQuiet()
    expect([await allReviews(), github.checks]).toEqual([[], []])
    await retargeted(pull)
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
  })

  test('while GitHub does not say what it requires, the event is a failed delivery', async () => {
    refuse(ASKS_FOR_RULES, 403, 1)
    await opened(pull)
    expect([await allReviews(), github.checks]).toEqual([[], []])

    refuse(ASKS_FOR_RULES, 503, 1)
    expect(await failureOf(opened(pull))).toContain('refused')
    expect(await allReviews()).toEqual([])
    // The check is offered once more without its annotations.
    refuse(/POST .*\/check-runs$/, 503, 2)
    expect(await failureOf(opened(pull))).toContain('refused')
    await opened(pull)
    expect(await statuses()).toEqual(['a:superseded'])
    expect(conclusions()).toEqual(['neutral'])
  })

  test('nobody asks again for a check that the App may not write', async () => {
    refuse(/POST .*\/check-runs$/, 403)
    expect(await failureOf(opened(pull))).toBeNull()
  })

  test('the delivery has failed before GitHub hangs up, though what it asked for still gets done', async () => {
    const clock = hangUpAtOnce()
    const answer = Promise.withResolvers<void>()
    during(ASKS_FOR_RULES, () => answer.promise)
    expect(await failureOf(opened(pull))).toContain('no answer from GitHub')
    clock.mockRestore()
    answer.resolve()
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
  })

  test('whatever it took to hear what the event is about', async () => {
    during(/GET .*\/pulls\/1$/, async () => {
      setSystemTime(Date.now() + GITHUB_ANSWER_MS)
    })
    const unreadable = eventOf(pull, 'opened', { pull_request: undefined })
    const delivery = receivePullRequest(unreadable, 'push')
    expect(await failureOf(delivery)).toContain('no answer from GitHub')
    await allQuiet()
  })

  test('no word hides that the commit is held for another pull request', async () => {
    studio.resumeAll()
    await readPull(pull, 'Rounds twice')
    studio.pause(SHOP)
    await opened(openPull({ number: 2 }))
    expect(conclusions()).toContain('neutral')
    expect(shownOn(sha('a'))).toEqual(['#1 failure'])
  })

  test('a review asked for as the pause ends keeps its turn', async () => {
    studio.resumeAll()
    studio.allow(1)
    model.hold()
    await opened(openPull({ number: 2, head: sha('b') }))
    await modelAsked(1)
    studio.pause(SHOP)
    during(ASKS_FOR_RULES, async () => {
      studio.resumeAll()
      await requestReview(REF)
    })
    await opened(pull)
    model.release()
    await allQuiet()
    expect(await statuses()).toEqual(['b:completed', 'a:completed'])
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success' })
  })

  test('an agent whose auto-merge was to wait for the review merges nothing by it', async () => {
    rules.autoMerge.set(1, 'code-whiskers[bot]').set(2, 'ana')
    let isOffInTime = false
    during(/POST .*\/check-runs$/, async () => {
      isOffInTime = !rules.autoMerge.has(1)
    })
    await opened(pull)
    expect(isOffInTime).toBe(true)
    await opened(openPull({ number: 2, head: sha('b') }))
    expect(checkOf(sha('b'))).toMatchObject(UNREAD)
    expect([...rules.autoMerge]).toEqual([[2, 'ana']])
  })

  test('nor by the word on another pull request with the commit, unless it was read for its own', async () => {
    const other = openPull({ number: 2, base: 'release' })
    rules.autoMerge.set(2, 'code-whiskers[bot]')
    let isOffInTime = false
    during(/POST .*\/check-runs$/, async () => {
      isOffInTime = !rules.autoMerge.has(2)
    })
    during(/GET .*\/rules\/branches\/release$/, () => opened(pull))
    await opened(other)
    expect(isOffInTime).toBe(true)

    studio.resumeAll()
    await readPull(change(other, { head: sha('c') }))
    rules.autoMerge.set(2, 'code-whiskers[bot]')
    studio.pause(SHOP)
    await pushed(pull, sha('c'))
    expect(checkOf(sha('c'))?.conclusion).toBe('neutral')
    expect([...rules.autoMerge]).toEqual([[2, 'code-whiskers[bot]']])
  })
})
