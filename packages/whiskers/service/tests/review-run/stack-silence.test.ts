import { afterEach, describe, expect, test } from 'bun:test'
import { applyDecision, requestReview } from '../../src/review'
import { forgetDecisions } from '../../src/review/recompute/queue'
import { tooLong } from '../support/diff'
import {
  allDone,
  allQuiet,
  blocker,
  change,
  diffOf,
  dueLooks,
  type FakePull,
  github,
  heard,
  joins,
  lastBody,
  laterPasses,
  model,
  modelAsked,
  openAndReview,
  opened,
  openPull,
  pushed,
  REF,
  readPull,
  reviewedThenJoined,
  saidAgo,
  sha,
  stacked,
  states,
  studio,
  useFakeWorld,
} from './support'

useFakeWorld()
afterEach(forgetDecisions)

const writes = () => github.calls.filter((call) => /^(POST|PATCH|PUT) \/repos\//.test(call)).length

describe('nothing is said again', () => {
  test('when the pull request joined first and was reviewed after', async () => {
    const pull = joins(openPull(), 17)
    await opened(pull)
    await stacked(pull)
    await allDone()
    await laterPasses()
    expect(states()).toEqual(['APPROVED'])
    expect(model.prompts).toHaveLength(1)
    expect(await dueLooks()).toEqual([])
  })

  test('when it joins before its review is posted', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await stacked(joins(pull, 1))
    await Bun.sleep(1_000)
    model.release()
    await allDone()
    await laterPasses()
    expect(states()).toEqual(['APPROVED'])
    expect(await dueLooks()).toEqual([])
  })

  test('of a verdict that somebody dismissed', async () => {
    const pull = await reviewedThenJoined('Money in floats')
    for (const review of github.reviews) review.state = 'DISMISSED'
    await stacked(pull)
    await laterPasses()
    expect(states()).toEqual(['DISMISSED'])
  })

  test('of a review that left a part unread, though it asks for changes', async () => {
    const pull = openPull()
    change(pull, { head: sha('c'), diff: `${diffOf(pull)}${tooLong()}` })
    await readPull(pull, 'Money in floats')
    saidAgo(27)
    await stacked(joins(pull, 5))
    await laterPasses()
    expect(states()).toEqual(['CHANGES_REQUESTED'])
    expect(await dueLooks()).toEqual([])
  })

  test('of an approval that does not suffice for another reason', async () => {
    const pull = joins(openPull(), 60)
    await opened(pull)
    await allDone()
    for (const action of ['stacked', 'labeled', 'stacked']) {
      await heard(change(pull, {}), action)
      await laterPasses()
    }
    expect(states()).toEqual(['APPROVED'])
  })

  test('on the lowest layer, where GitHub goes on counting what was said before', async () => {
    const pull = await reviewedThenJoined()
    if (pull.stack) pull.stack.position = 1
    await stacked(pull)
    await laterPasses()
    expect(states()).toEqual(['APPROVED'])
    expect(await dueLooks()).toEqual([])
    github.changedFiles = ['README.md']
    await pushed(pull, sha('b'))
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(states()).toEqual(['APPROVED'])
  })

  test('of a pull request that stands alone, and GitHub is not asked about it', async () => {
    const pull = await openAndReview()
    saidAgo(27)
    const before = github.calls.length
    await heard(change(pull, { title: 'Cents' }), 'edited')
    await laterPasses()
    expect(github.calls).toHaveLength(before)
    expect(states()).toEqual(['APPROVED'])
  })

  test('once it is closed, or nobody reviewed it', async () => {
    const closed = await reviewedThenJoined()
    change(closed, { state: 'closed' })
    await stacked(closed)
    await heard(openPull({ number: 2, head: sha('b') }), 'labeled')
    await stacked(joins(github.pulls[1] as FakePull, 1))
    const said = writes()
    await laterPasses()
    expect(states()).toEqual(['APPROVED'])
    expect(writes()).toBe(said)
    expect(await dueLooks()).toEqual([])
  })
})

describe('an approval GitHub does not count', () => {
  test('does not keep a second look silent', async () => {
    await reviewedThenJoined()
    await requestReview(REF)
    await allDone()
    expect(states()).toEqual(['APPROVED', 'APPROVED'])
    expect(lastBody()).toContain('Read it all.')
    await laterPasses()
    expect(states()).toHaveLength(2)
  })

  test('does not keep a request for changes silent that was made before', async () => {
    const pull = await reviewedThenJoined('Money in floats')
    model.findings = [blocker('Money in floats')]
    await pushed(pull, sha('b'))
    await allDone()
    await laterPasses()
    expect(states()).toEqual(['CHANGES_REQUESTED', 'CHANGES_REQUESTED'])
  })

  test('does not let a push of docs pass unread', async () => {
    const pull = await reviewedThenJoined()
    github.changedFiles = ['README.md']
    await pushed(pull, sha('b'))
    await allDone()
    await laterPasses()
    expect(model.prompts).toHaveLength(2)
    expect(github.reviews.map(({ commit, state }) => `${commit[0]} ${state}`)).toEqual([
      'a APPROVED',
      'b APPROVED',
    ])
  })

  test('is replaced by one that counts when a decision changes the verdict', async () => {
    const pull = await reviewedThenJoined('Money in floats')
    await heard(change(pull, {}), 'labeled')
    await allQuiet()
    saidAgo(20)
    joins(pull, 5, 120)
    await heard(pull, 'labeled')
    studio.dismiss('Money in floats')
    await applyDecision(REF)
    await laterPasses()
    expect(states().at(-1)).toBe('APPROVED')
    expect(states().filter((state) => state === 'APPROVED')).toHaveLength(1)
  })
})
