import { type Mock, spyOn } from 'bun:test'
import { loopReadiness, type PrRef, receivePullRequest } from '../../../src/review'
import { GITHUB_ANSWER_MS } from '../../../src/review/constants'
import { sha } from './changes'
import { change, eventOf, github, openPull } from './github'
import { ago } from './stacks'
import type { FakeGithub, FakePull } from './types'
import { allDone } from './world'

/** The pull request `openPull` opens when it is told nothing else. */
export const REF: PrRef = { owner: 'acme', repo: 'shop', prNumber: 1 }

export const refOf = ({ owner, repo, number }: FakePull): PrRef => ({
  owner,
  repo,
  prNumber: number,
})
export const readinessOf = (pull: FakePull) => loopReadiness(refOf(pull))

/** News that asks for no review. */
export const heard = (pull: FakePull, action: string) =>
  receivePullRequest(eventOf(pull, action), 'none')
export const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')
export const pushed = (pull: FakePull, head: string) =>
  receivePullRequest(eventOf(change(pull, { head }), 'synchronize'), 'push')
/** Another base branch: its whole diff is read again. */
export const retargeted = (pull: FakePull) =>
  receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
export const closed = (pull: FakePull) => heard(change(pull, { state: 'closed' }), 'closed')
export const reopened = (pull: FakePull) =>
  receivePullRequest(eventOf(change(pull, { state: 'open' }), 'reopened'), 'push')

/** GitHub's patience with a webhook ends in a millisecond, until this is restored. */
export function hangUpAtOnce(): Mock<typeof setTimeout> {
  const { setTimeout: wait } = globalThis
  const hurried = (run: () => void, ms = 0, ...own: unknown[]) =>
    wait(run, ms > GITHUB_ANSWER_MS / 2 && ms <= GITHUB_ANSWER_MS ? 1 : ms, ...own)
  return spyOn(globalThis, 'setTimeout').mockImplementation(hurried as typeof setTimeout)
}

/** Why GitHub lists a delivery as failed; null for one that was taken. */
export const failureOf = (delivery: Promise<unknown>): Promise<string | null> =>
  delivery.then(
    () => null,
    ({ message }: Error) => message,
  )

/** GitHub takes our approval back when the branch is another one. */
async function replaced(pull: FakePull, letter: string, patch: Partial<FakePull>): Promise<void> {
  for (const review of github.reviews) {
    if (review.number === pull.number && review.state === 'APPROVED') review.state = 'DISMISSED'
  }
  change(pull, patch)
  await pushed(pull, sha(letter))
}

/** Its branch is built anew on other code, which may show the change elsewhere. */
export async function rebased(pull: FakePull, letter: string, diff = pull.diff): Promise<void> {
  github.isRewritten = true
  await replaced(pull, letter, { diff })
}

const broughtBy =
  (commits: Pick<FakeGithub, 'hasMerge'>) =>
  async (pull: FakePull, letter: string, push: string, diff = pull.diff): Promise<void> => {
    Object.assign(github, { isRewritten: false, ...commits })
    await replaced(pull, letter, { push, diff })
  }

/** The base branch is merged into it, alone or with commits: `push` is all that is new since. */
export const merged = broughtBy({ hasMerge: true })
/** The author pushes commits, and no merge is among them. */
export const committed = broughtBy({ hasMerge: false })

/** Joins stack 119 as its third layer, `seconds` ago. The worker has not heard of it yet. */
export const joins = (pull: FakePull, seconds: number, number = 119) =>
  change(pull, { stack: { number, position: 3, base: 'main', joinedAt: ago(seconds) } })
export const stacked = (pull: FakePull) => heard(pull, 'stacked')

export async function openAndReview(): Promise<FakePull> {
  const pull = openPull()
  await opened(pull)
  await allDone()
  return pull
}
