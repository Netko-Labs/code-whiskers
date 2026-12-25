import { beforeEach, describe, expect, test } from 'bun:test'
import { answerMergeQueue, pullUnderCurrentName, receivePullRequest } from '../../src/review'
import {
  allDone,
  allPulls,
  allReviews,
  blocker,
  change,
  checkOf,
  during,
  EVERY_ATTEMPT,
  eventOf,
  type FakePull,
  github,
  heard,
  model,
  modelAsked,
  openPull,
  pushed,
  REF,
  readPull,
  refuse,
  retargeted,
  sha,
  useFakeWorld,
} from './support'

const NEW_NAME = { owner: 'acme-labs', repo: 'storefront' }
const RENAMED = { ...NEW_NAME, prNumber: 1 }
/** The commit the queue built. */
const QUEUED = sha('e')
const ASKED_ABOUT_IT = /^GET .*\/pulls\/1$/

useFakeWorld()

let pull: FakePull
beforeEach(async () => {
  pull = openPull()
  await readPull(pull, 'Rounds twice')
  github.calls.length = 0
})

const questions = () => github.calls.filter((call) => ASKED_ABOUT_IT.test(call)).length
const queued = (name: string) =>
  answerMergeQueue({
    action: 'checks_requested',
    merge_group: {
      head_sha: QUEUED,
      head_ref: `refs/heads/gh-readonly-queue/main/pr-1-${sha('0')}`,
    },
    repository: { id: 900, full_name: name },
  })

describe('a webhook that is the first to use the new name of a repository', () => {
  beforeEach(() => {
    change(pull, NEW_NAME)
  })

  test('finds the pull request, and what we know of it takes the name', async () => {
    expect(await pullUnderCurrentName(RENAMED, 900)).toEqual(RENAMED)
    expect(await allPulls()).toMatchObject([NEW_NAME])
    expect(await allReviews()).toMatchObject([NEW_NAME])
    expect(await pullUnderCurrentName(RENAMED, 900)).toEqual(RENAMED)
    expect(questions()).toBe(1)
  })

  test('of a merge queue is answered with the review from before', async () => {
    expect(await queued('acme-labs/storefront')).toBe('failure')
    expect(checkOf(QUEUED)?.output?.title).toStartWith('#1 holds the queue: Needs changes')
  })

  test('is not answered while GitHub is silent, so that it is asked again', async () => {
    refuse(ASKED_ABOUT_IT, 502, 1)
    await expect(queued('acme-labs/storefront')).rejects.toThrow('refused')
    expect(checkOf(QUEUED)).toBeUndefined()
    expect(await queued('acme-labs/storefront')).toBe('failure')
  })

  test('has it reviewed against the base branch that GitHub names with it', async () => {
    change(pull, { base: 'release' })
    await pullUnderCurrentName(RENAMED, 900)
    await allDone()
    expect(await allReviews()).toMatchObject([
      { ...NEW_NAME, baseRef: 'main' },
      { ...NEW_NAME, baseRef: 'release', status: 'completed' },
    ])
  })
})

describe('the brief of a pull request that was ready to merge', () => {
  const brief = () => github.comments.find(({ number }) => number === 2)?.body
  beforeEach(async () => {
    pull = openPull({ number: 2, head: sha('b') })
    await readPull(pull)
    expect(brief()).toStartWith('## Merge brief — Ready to merge')
  })

  test('says how a review ended that was under way while the name changed', async () => {
    model.hold()
    model.findings = [blocker('Rounds twice')]
    await pushed(pull, sha('c'))
    await modelAsked(3)
    change(pull, NEW_NAME)
    model.release()
    await allDone()
    expect(brief()).toStartWith('## Merge brief — Needs changes')
  })

  test('promises nothing once a second review broke and the name changed as that was told', async () => {
    model.failures = EVERY_ATTEMPT
    during(/POST .*\/issues\/2\/comments$/, () => heard(change(pull, NEW_NAME), 'edited'))
    await retargeted(pull)
    await allDone()
    expect(brief()).toStartWith('## Merge brief — Out of date')
  })
})

test('one that comes late, with the name from before, finds it under the one of now', async () => {
  await receivePullRequest(eventOf(change(pull, NEW_NAME), 'edited'), 'none')
  expect(await pullUnderCurrentName(REF, 900)).toEqual(RENAMED)
  expect(await queued('acme/shop')).toBe('failure')
})

test('one with a name that another repository has by now goes by the one we know', async () => {
  await receivePullRequest(eventOf(change(pull, NEW_NAME), 'edited'), 'none')
  change(pull, { owner: 'acme', repo: 'shop', repositoryId: 901 })
  expect(await pullUnderCurrentName(REF, 900)).toEqual(RENAMED)
})

test('a name we know, a repository we never met and a webhook without its id cost no question', async () => {
  const other = { owner: 'acme', repo: 'till', prNumber: 1 }
  expect(await pullUnderCurrentName(REF, 900)).toEqual(REF)
  expect(await pullUnderCurrentName(other, 901)).toEqual(other)
  expect(await pullUnderCurrentName(other)).toEqual(other)
  expect(questions()).toBe(0)
})
