import { describe, expect, test } from 'bun:test'
import { receivePullRequest } from '../../src/review'
import {
  allDone,
  allReviews,
  change,
  checkOf,
  during,
  eventOf,
  type FakePull,
  github,
  model,
  modelAsked,
  openPull,
  sha,
  statuses,
  until,
  useFakeWorld,
} from './support'

useFakeWorld()

const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')
const pushed = (pull: FakePull, headSha: string) =>
  receivePullRequest(eventOf(change(pull, { head: headSha }), 'synchronize'), 'push')

/** Gives the pull request a new base branch while others take every place: its review has to wait. */
async function retargetedInAQueue(pull: FakePull): Promise<void> {
  const asked = model.prompts.length
  model.hold()
  for (const number of [2, 3, 4]) await opened(openPull({ number, head: sha(`${number}`) }))
  await modelAsked(asked + 2)
  await receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
}

/** Until the first review has its verdict and the second one still waits. */
async function firstOneDone(count: number): Promise<void> {
  await until('the first verdict', async () => {
    const ofPull = (await allReviews()).filter(({ prNumber }) => prNumber === 1)
    return ofPull.length === count && ofPull.at(-2)?.status === 'completed'
  })
  expect((await statuses()).at(-1)).toMatch(/:pending$/)
}

describe('a new base branch that comes while the old verdict goes out', () => {
  test('keeps the check open until the new diff was read', async () => {
    const pull = openPull()
    during(/POST .*\/pulls\/1\/reviews$/, () => retargetedInAQueue(pull))
    await opened(pull)
    await firstOneDone(2)
    expect(checkOf(sha('a'))).toMatchObject({ status: 'queued', conclusion: null })
    expect(github.comments).toEqual([])

    model.release()
    await allDone()
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success' })
    expect(github.checks.filter(({ conclusion }) => conclusion === null)).toEqual([])
  })

  test('opens a new check when GitHub is already being told of the old verdict', async () => {
    const pull = openPull()
    during(/POST .*\/pulls\/1\/reviews$/, async () =>
      during(/PATCH .*\/check-runs\/1$/, () => retargetedInAQueue(pull)),
    )
    await opened(pull)
    await firstOneDone(2)
    expect(checkOf(sha('a'))).toMatchObject({ status: 'queued', conclusion: null })

    model.release()
    await allDone()
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success' })
  })

  test('keeps it open also when the push had only changed docs', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    github.changedFiles = ['README.md']
    during(/GET .*\/compare\//, () => retargetedInAQueue(pull))
    await pushed(pull, sha('b'))
    await firstOneDone(3)
    expect(checkOf(sha('b'))).toMatchObject({ status: 'queued', conclusion: null })
  })
})
