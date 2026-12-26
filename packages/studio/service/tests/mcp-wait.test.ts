import { beforeEach, describe, expect, test } from 'bun:test'
import type { LoopStatus } from '@code-whiskers/studio-domain'
import type { WaitClock } from '../src/mcp'
import { waitForReview } from '../src/mcp/wait'
import { fakeWorker, HEAD, NEWER, review, status } from './shared/fake-worker'

const PR = { owner: 'acme-labs', repo: 'checkout', number: 418, slug: 'acme-labs/checkout' }
const REVIEWED = {
  state: 'completed',
  reviewedHead: HEAD,
  verdict: 'needs_changes',
  round: 2,
} as const

const worker = fakeWorker()
let waited = 0
let stopsAfterMs = Number.POSITIVE_INFINITY
const clock: WaitClock = {
  now: () => waited,
  sleep: async (ms) => {
    waited = Math.min(waited + ms, stopsAfterMs)
  },
  isStopping: () => waited >= stopsAfterMs,
}

async function wait(sha = HEAD.slice(0, 7), timeoutSeconds = 45) {
  const result = await waitForReview(PR, { sha, timeoutSeconds, detail: 'digest' }, clock)
  return { text: result.content[0]?.text ?? '', isError: result.isError ?? false }
}

/** One answer until `seconds` have passed, then another. */
const until = (seconds: number, first: Partial<LoopStatus>, then: Partial<LoopStatus>) => () =>
  status(waited < seconds * 1_000 ? first : then)

beforeEach(() => {
  waited = 0
  stopsAfterMs = Number.POSITIVE_INFINITY
  worker.answers('contract', () => review())
})

describe('waitForReview', () => {
  test('returns the digest as soon as the push is reviewed', async () => {
    worker.answers('status', until(12, {}, REVIEWED))
    const { text, isError } = await wait()
    expect(text).toStartWith('needs_changes · round 2 · abcdef1 · 1 blocker')
    expect(isError).toBe(false)
    expect(waited).toBe(15_000)
    expect(worker.calls.at(-1)?.url.search).toBe(`?sha=${HEAD}`)
  })

  test('one call ends within a minute and says how to go on, whatever was asked for', async () => {
    worker.answers('status', () => status())
    const { text, isError } = await wait(HEAD.slice(0, 7), 600)
    expect(waited).toBe(45_000)
    expect(text).toBe(
      'abcdef1 is being reviewed. It was asked for 45s ago. Call wait_for_review again with abcdef1.',
    )
    expect(isError).toBe(false)
  })

  test('a server that has to go answers whoever waits, and says how to go on', async () => {
    worker.answers('status', () => status())
    stopsAfterMs = 12_000
    const { text, isError } = await wait()
    expect(waited).toBe(12_000)
    expect(text).toEndWith('Call wait_for_review again with abcdef1.')
    expect(isError).toBe(false)
  })

  test.each([
    ['failed', { error: 'The model did not answer in time.' }, 'request_review'],
    ['paused', {}, 'reviews are paused for this repository'],
    ['closed', {}, 'closed pull request'],
    ['superseded', {}, 'replaced by a newer push'],
  ] as const)('a %s push ends the wait at once, saying why', async (state, patch, reason) => {
    worker.answers('status', () => status({ state, ...patch }))
    const { text, isError } = await wait()
    expect(waited).toBe(0)
    expect(isError).toBe(true)
    expect(text).toContain(reason)
    if ('error' in patch) expect(text).toContain('The model did not answer in time')
  })

  test('a push GitHub does not show yet is waited for; one that never arrives is named', async () => {
    const another = { ...REVIEWED, head: NEWER, reviewedHead: NEWER }
    worker.answers('status', until(10, another, REVIEWED))
    expect((await wait()).text).toStartWith('needs_changes')
    expect(waited).toBe(10_000)

    waited = 0
    worker.answers('status', () => status({ head: NEWER }))
    const { text, isError } = await wait()
    expect(waited).toBe(20_000)
    expect(isError).toBe(true)
    expect(text).toContain('abcdef1 is not the newest push of acme-labs/checkout#418')
    expect(text).toContain(`Wait for ${NEWER}`)
  })

  test('a wait too short to tell names the newer push, so that no agent asks for the old one for ever', async () => {
    worker.answers('status', () => status({ head: NEWER }))
    const { text, isError } = await wait(HEAD, 5)
    expect(waited).toBe(5_000)
    expect(isError).toBe(false)
    expect(text).toContain('Call wait_for_review again with abcdef1.')
    expect(text).toEndWith('If fedcba9 came after it, wait for that one.')
  })

  test('a push nobody has confirmed yet is waited for, not called replaced', async () => {
    worker.answers('status', () =>
      status({ ...REVIEWED, state: 'none', head: null, reviewedHead: NEWER }),
    )
    const { text, isError } = await wait()
    expect(waited).toBe(45_000)
    expect(isError).toBe(false)
    expect(text).toStartWith('abcdef1 has not been reviewed yet')
    expect(text).toContain('a person, who can ask for the review on the pull request')
  })

  test('a deploy of whiskers in the middle of the wait does not end it', async () => {
    let asked = 0
    worker.answers('status', () => {
      asked += 1
      worker.setReachable(asked > 1)
      return asked === 1 ? Response.json({}, { status: 503 }) : status(REVIEWED)
    })
    const impatient: WaitClock = {
      ...clock,
      sleep: async (ms) => {
        await clock.sleep(ms)
        if (waited >= 10_000) worker.setReachable(true)
      },
    }
    const result = await waitForReview(
      PR,
      { sha: HEAD, timeoutSeconds: 45, detail: 'digest' },
      impatient,
    )
    expect(result.content[0]?.text).toStartWith('needs_changes')
    expect(waited).toBe(10_000)
  })

  test('whiskers staying away is an error that names it', async () => {
    worker.setReachable(false)
    const { text, isError } = await wait()
    expect(isError).toBe(true)
    expect(text).toContain('whiskers does not answer right now')
  })

  test('the review of an older push comes with a note about the newer one', async () => {
    worker.answers('status', () => status({ ...REVIEWED, state: 'running', head: NEWER }))
    const { text } = await wait()
    expect(text).toContain('not of the newest push. fedcba9 is being reviewed.')
    expect(text).toContain('src/a.ts:12')
  })

  test('a second review of the same commit is waited for', async () => {
    worker.answers('contract', () => review({ round: waited < 10_000 ? 2 : 3 }))
    worker.answers('status', until(10, { ...REVIEWED, state: 'running' }, REVIEWED))
    expect((await wait()).text).toContain('round 3')
  })

  test.each([
    ['failed', 'Out of credit.', 'request_review'],
    ['paused', null, 'reviews are paused'],
  ] as const)(
    'one that %s leaves no verdict to go by, though the first is still there',
    async (state, error, next) => {
      worker.answers('contract', () => review({ verdict: 'mergeable', blockers: [] }))
      worker.answers('status', () => status({ ...REVIEWED, verdict: 'mergeable', state, error }))
      const { text, isError } = await wait()
      expect(isError).toBe(true)
      expect(text).not.toContain('mergeable')
      expect(text).toContain(next)
    },
  )

  test('the last verdict on a pull request that closed is still handed out, saying so', async () => {
    worker.answers('status', () => status({ ...REVIEWED, state: 'closed' }))
    const { text, isError } = await wait()
    expect(isError).toBe(false)
    expect(text).toContain('Note: the pull request is closed.')
  })
})
