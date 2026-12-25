import { afterEach, describe, expect, test } from 'bun:test'
import { recordPullRequest } from '../../src/mutations'
import { forgetDecisions } from '../../src/review/recompute/queue'
import { recomputeReview } from '../../src/review/recompute/recompute'
import { SILENT_AFTER_MS } from '../../src/review/run/constants'
import { reconcilePullRequests } from '../../src/review/run/reconcile'
import { factsOf } from '../../src/review/run/utils'
import {
  allDone,
  allQuiet,
  change,
  dueLooks,
  during,
  eventOf,
  github,
  heard,
  joins,
  lastBody,
  laterPasses,
  loseAnswer,
  model,
  opened,
  openPull,
  REF,
  refuse,
  reviewedThenJoined,
  saidAgo,
  sha,
  stacked,
  states,
  studio,
  useFakeWorld,
  VERDICT_GOES_OUT,
} from './support'

useFakeWorld()
afterEach(forgetDecisions)

describe('a verdict from before the pull request joined its stack', () => {
  test('is said again when GitHub tells of the joining, five seconds later', async () => {
    const pull = await reviewedThenJoined()
    const before = { checks: github.checks.length, comments: github.comments.length }
    await stacked(pull)
    await allQuiet()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
    expect(github.reviews.at(-1)).toMatchObject({ commit: sha('a') })
    expect(lastBody()).toStartWith('**Approved** · the same verdict as above.')
    expect(lastBody()).toContain('before a pull request joined its stack')
    // Not read again, and neither the check nor the brief says anything new.
    expect(model.prompts).toHaveLength(1)
    expect({ checks: github.checks.length, comments: github.comments.length }).toEqual(before)
  })

  test('is said again as a request for changes too', async () => {
    const pull = await reviewedThenJoined('Money in floats')
    await stacked(pull)
    await allQuiet()
    expect(states()).toEqual(['CHANGES_REQUESTED', 'CHANGES_REQUESTED'])
    expect(lastBody()).toStartWith('**Changes requested** · the same verdict as above.')
    expect(model.prompts).toHaveLength(1)
  })

  test('is said again whichever webhook is the first to name the stack', async () => {
    const pull = await reviewedThenJoined()
    await heard(pull, 'labeled')
    await allQuiet()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
  })

  test('is said once, however often and late GitHub tells of it', async () => {
    const pull = await reviewedThenJoined()
    const event = eventOf(pull, 'stacked')
    await stacked(pull)
    await allQuiet()
    await Promise.all([stacked(pull), stacked(pull)])
    await allQuiet()
    change(pull, { title: 'Count money in whole cents' })
    await heard(pull, 'edited')
    await laterPasses()
    // The event as it was sent at first, hours after everything else.
    await recordPullRequest(factsOf(event.pull_request as NonNullable<typeof event.pull_request>))
    await stacked(pull)
    await laterPasses()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
    expect(await dueLooks()).toEqual([])
  })

  test('is said once by two workers that hear of it at the same moment', async () => {
    const pull = await reviewedThenJoined()
    const { pull_request: told } = eventOf(pull, 'stacked')
    await recordPullRequest(factsOf(told as NonNullable<typeof told>))
    await Promise.all([recomputeReview(REF), recomputeReview(REF), recomputeReview(REF)])
    await laterPasses()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
  })

  test('is said once when the answer to it gets lost, and when GitHub is away at first', async () => {
    const pull = await reviewedThenJoined()
    refuse(VERDICT_GOES_OUT, 502, 1)
    await stacked(pull)
    await allQuiet()
    expect(states()).toEqual(['APPROVED'])
    loseAnswer(VERDICT_GOES_OUT)
    await reconcilePullRequests()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
    await laterPasses()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
    expect(await dueLooks()).toEqual([])
  })

  test('is said by the next worker when the one that heard of it was gone too soon', async () => {
    const pull = await reviewedThenJoined()
    const { pull_request: told } = eventOf(pull, 'stacked')
    await recordPullRequest(factsOf(told as NonNullable<typeof told>))
    expect(await dueLooks()).toHaveLength(1)
    await laterPasses()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
  })

  test('is said again by the daily look when no webhook ever told of the stack', async () => {
    await reviewedThenJoined()
    await reconcilePullRequests()
    expect(states()).toEqual(['APPROVED'])
    await reconcilePullRequests(Date.now() + SILENT_AFTER_MS + 1)
    await laterPasses()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
    expect(model.prompts).toHaveLength(1)
  })

  test('is said again each time it joins, also the stack it was in before', async () => {
    const pull = await reviewedThenJoined()
    await stacked(pull)
    await laterPasses()
    expect(await dueLooks()).toEqual([])
    saidAgo(4)
    // GitHub tells nobody that it left.
    joins(pull, 2)
    await stacked(pull)
    await allQuiet()
    expect(states()).toEqual(['APPROVED', 'APPROVED', 'APPROVED'])
    saidAgo(1)
    joins(pull, 0, 120)
    await stacked(pull)
    await allQuiet()
    expect(states()).toHaveLength(4)
  })

  test('is said again when it joins another one at the moment it is said', async () => {
    const pull = await reviewedThenJoined()
    during(VERDICT_GOES_OUT, () => stacked(joins(pull, -1, 120)))
    await stacked(pull)
    await allQuiet()
    expect(states()).toHaveLength(3)
  })

  test('is said again if GitHub dates it like the joining, for that may have come after', async () => {
    const pull = await reviewedThenJoined()
    await stacked(pull)
    await allQuiet()
    const repeated = github.reviews.at(-1)
    if (repeated) repeated.at = pull.stack?.joinedAt
    await laterPasses()
    expect(states()).toHaveLength(3)
    expect(await dueLooks()).toEqual([])
  })

  test('is what people have left of it by then', async () => {
    const pull = await reviewedThenJoined('Money in floats')
    studio.dismiss('Money in floats')
    await stacked(pull)
    await laterPasses()
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
    expect(lastBody()).toContain('every blocker of round 1 was answered, dismissed or withdrawn')
  })
})

test('a verdict posted while GitHub tells of the joining is looked at when the review ends', async () => {
  const pull = openPull()
  // The first thing asked once the verdict is out.
  during(/GET .*\/pulls\/1\/reviews\/\d+\/comments$/, async () => {
    saidAgo(27)
    await stacked(joins(pull, 5))
  })
  await opened(pull)
  await allDone()
  await laterPasses()
  expect(states()).toEqual(['APPROVED', 'APPROVED'])
  expect(model.prompts).toHaveLength(1)
})
