import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { PAUSED_SUMMARY } from '../src/mutations/reviews/constants'
import { mergePullRequest } from '../src/review'
import { CHECK_NAME } from '../src/review/constants'
import { respond, signInAnswer } from './support/signed-in-github'

const HEAD = 'a'.repeat(40)
const REPO = '/repos/acme-labs/checkout'
const PULL = { owner: 'acme-labs', repo: 'checkout', prNumber: 418 }
const ORDER = { pr: PULL, isAuto: true, head: HEAD, method: 'squash' } as const
const WAITS_FOR_US = {
  type: 'required_status_checks',
  parameters: { required_status_checks: [{ context: CHECK_NAME }] },
}

type Setup = {
  isAutoMergeOff?: boolean
  isPaused?: boolean
  pull?: { state?: string; draft?: boolean }
  rules?: { type: string; parameters: object }[]
  /** The checks of the older kind of branch protection. */
  contexts?: string[]
  refusal?: string
}

const { app } = whiskersEnvConfig
const before = { ...app }
let setup: Setup = {}
let switchedOn: object[] = []

function answer(url: URL, body: unknown): Response {
  const signIn = signInAnswer(url)
  if (signIn) return signIn
  if (url.pathname === '/api/internal/repository') {
    return Response.json({ isWatched: !setup.isPaused })
  }
  if (url.pathname === '/graphql') {
    switchedOn.push(JSON.parse(String(body)).variables)
    if (setup.refusal) return respond(url, { errors: [{ message: setup.refusal }] })
    return respond(url, { data: { enablePullRequestAutoMerge: { clientMutationId: null } } })
  }
  if (url.pathname === REPO) return respond(url, { allow_auto_merge: !setup.isAutoMergeOff })
  if (url.pathname === `${REPO}/pulls/418`) {
    const pull = { state: 'open', draft: false, node_id: 'PR_1', head: { sha: HEAD } }
    return respond(url, { ...pull, base: { ref: 'main' }, ...setup.pull })
  }
  if (url.pathname === `${REPO}/rules/branches/main`) return respond(url, setup.rules ?? [])
  if (url.pathname === `${REPO}/branches/main`) {
    const { contexts = [] } = setup
    return respond(url, { protection: { required_status_checks: { contexts } } })
  }
  return respond(url, [])
}

const github = spyOn(globalThis, 'fetch')
const left = async (
  toGithub: Setup,
  order: Partial<Parameters<typeof mergePullRequest>[0]> = {},
) => {
  setup = toGithub
  return await mergePullRequest({ ...ORDER, ...order })
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  switchedOn = []
  github.mockImplementation((async (input: Request | URL | string, init?: RequestInit) =>
    answer(new URL(input instanceof Request ? input.url : input), init?.body)) as typeof fetch)
})
afterEach(() => Object.assign(app, before))
afterAll(() => github.mockRestore())

describe('a merge left to GitHub', () => {
  test('is bound to the commit that was checked, where the branch waits for our check', async () => {
    // With a merge queue GitHub adds it there, once the checks pass.
    const queue = { type: 'merge_queue', parameters: {} }
    for (const waits of [
      { rules: [WAITS_FOR_US] },
      { rules: [WAITS_FOR_US, queue] },
      { contexts: ['build', CHECK_NAME] },
    ]) {
      expect(await left(waits)).toEqual({ isAutoMerge: true, method: 'squash' })
    }
    const bound = { id: 'PR_1', mergeMethod: 'SQUASH', head: HEAD }
    expect(switchedOn).toEqual([bound, bound, bound])
  })

  test('is refused where GitHub would not wait for the review', async () => {
    const others = { parameters: { required_status_checks: [{ context: 'build' }] } }
    for (const waits of [{}, { rules: [{ ...WAITS_FOR_US, ...others }], contexts: ['build'] }]) {
      expect(await left(waits)).toMatchObject({ error: expect.stringContaining(CHECK_NAME) })
    }
    expect(switchedOn).toEqual([])
  })

  test('is refused while reviews are paused, and on a commit from then until it is read', async () => {
    const rules = [WAITS_FOR_US]
    Object.assign(app, { internalToken: 'for-tests', webBaseUrl: 'https://studio.test' })
    expect(await left({ rules, isPaused: true })).toEqual({
      error: expect.stringMatching(/^reviews are paused .* hand over to a person$/),
    })
    const unread = { ...PULL, headSha: HEAD, summary: PAUSED_SUMMARY }
    await db.insert(reviewTable).values({ ...unread, status: 'superseded' })
    expect(await left({ rules })).toEqual({
      error: expect.stringMatching(/^reviews were paused .* call request_review first$/),
    })
    expect(switchedOn).toEqual([])
    await db.insert(reviewTable).values({ ...PULL, headSha: HEAD, status: 'pending' })
    expect(await left({ rules })).toEqual({ isAutoMerge: true, method: 'squash' })
  })

  test('is refused while the pull request cannot merge, or the repository has it off', async () => {
    const rules = [WAITS_FOR_US]
    const notOpen = { error: 'the pull request is not open, or is a draft' }
    expect(await left({ rules, pull: { draft: true } })).toEqual(notOpen)
    expect(await left({ rules, pull: { state: 'closed' } })).toEqual(notOpen)
    const isOff = { error: 'auto-merge is off in this repository' }
    expect(await left({ rules, isAutoMergeOff: true })).toEqual(isOff)
    expect(switchedOn).toEqual([])
  })

  test("is refused in GitHub's words, which come without a status here", async () => {
    const refusal = 'Pull request is in clean status'
    expect(await left({ rules: [WAITS_FOR_US], refusal })).toEqual({
      error: expect.stringMatching(
        /^GitHub refused auto-merge: .*Pull request is in clean status/s,
      ),
    })
  })

  test('uses a method every ruleset of the branch allows', async () => {
    const allows = (...allowedMergeMethods: string[]) => ({
      type: 'pull_request',
      parameters: { allowed_merge_methods: allowedMergeMethods },
    })
    const rules = [WAITS_FOR_US, allows('squash', 'rebase'), allows('merge', 'rebase')]
    const rebased = { isAutoMerge: true, method: 'rebase' } as const
    expect(await left({ rules }, { method: undefined })).toEqual(rebased)
    expect(await left({ rules }, { method: 'squash' })).toEqual({
      error: 'this repository does not allow squash; it allows rebase',
    })
  })
})
