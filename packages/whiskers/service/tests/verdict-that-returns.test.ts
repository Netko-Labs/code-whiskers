import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, loopReadiness } from '../src/review'
import { allDone, endReviews, statuses } from './review-run/support'
import { CART_DIFF, nameOf, SKIPS } from './support/cart'
import { deliver } from './support/deliver'
import { eventually } from './support/eventually'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.delta = CART_DIFF
  pull.raises = () => [SKIPS]
  await deliver(pull)
  await allDone()
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

/** The two places where people decide about the one blocker, and can change their mind. */
const inConsole = (isLetGo: boolean) => {
  pull.dismissed = isLetGo ? [nameOf(SKIPS)] : []
}
const onGithub = (isLetGo: boolean) => {
  const resolvedBy = isLetGo ? { login: 'ana' } : null
  Object.assign(pull.threads[0] ?? {}, { isResolved: isLetGo, resolvedBy })
}
const PLACES = [
  { place: 'the console', decide: inConsole },
  { place: 'GitHub', decide: onGithub },
]

/** The check, which people and auto-merge go by, and what an agent is told. */
async function mergeable() {
  const ready = await loopReadiness(REF)
  const isReady = ready !== null && !('error' in ready) && ready.isReady
  return { conclusion: pull.checks.at(-1)?.conclusion, isReady }
}
const YES = { conclusion: 'success', isReady: true }
const NO = { conclusion: 'failure', isReady: false }

describe.each(PLACES)('what was decided in $place', ({ decide }) => {
  test.each([
    { isLetGo: true, was: NO, is: YES },
    { isLetGo: false, was: YES, is: NO },
  ])('while the pull request was closed counts once it is reopened: %o', async (one) => {
    decide(!one.isLetGo)
    await applyDecision(REF)
    expect(await mergeable()).toEqual(one.was)

    pull.state = 'closed'
    await deliver(pull, 'closed', 'none')
    decide(one.isLetGo)
    expect(await applyDecision(REF)).toEqual({ state: 'closed' })
    pull.state = 'open'
    await deliver(pull, 'reopened')
    await eventually(async () => expect(await mergeable()).toEqual(one.is))
    expect(pull.slices).toHaveLength(1)
  })

  test('before a push was taken back counts for the commit that is the head again', async () => {
    decide(true)
    await applyDecision(REF)
    const { head } = pull
    pull.head = 'aaaaaaa2'
    decide(false)
    expect(await applyDecision(REF)).toEqual({ state: 'moved' })

    pull.head = head
    await deliver(pull)
    await eventually(async () => expect(await mergeable()).toEqual(NO))
    expect(await statuses()).toEqual(['a:completed'])
  })
})
