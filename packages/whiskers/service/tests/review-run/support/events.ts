import { loopReadiness, type PrRef, receivePullRequest } from '../../../src/review'
import { sha } from './changes'
import { change, eventOf, github, openPull } from './github'
import { ago } from './stacks'
import type { FakePull } from './types'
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

/** Its branch is built anew on other code: GitHub takes our approval back, and may show the change elsewhere. */
export async function rebased(pull: FakePull, letter: string, diff = pull.diff): Promise<void> {
  github.isRewritten = true
  for (const review of github.reviews) {
    if (review.number === pull.number && review.state === 'APPROVED') review.state = 'DISMISSED'
  }
  change(pull, { diff })
  await pushed(pull, sha(letter))
}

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
