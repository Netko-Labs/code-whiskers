import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { reviewerInWhiskers, testReviewerInWhiskers } from '../src/whiskers'

const REVIEWER = {
  provider: 'claude',
  model: 'claude-sonnet-5-6',
  isAgentic: true,
  credentials: [{ name: 'ANTHROPIC_API_KEY', isSet: true }],
  executable: null,
  problems: [],
}
const TEST = {
  provider: 'claude',
  model: 'claude-sonnet-5-6',
  isOk: true,
  latencyMs: 9,
  error: null,
}

const original = studioEnvConfig.whiskers.internalToken
const worker = spyOn(globalThis, 'fetch')
const says = (respond: (url: URL, request: RequestInit) => Response | Promise<Response>) =>
  worker.mockImplementation(respond as unknown as typeof fetch)
const answers = (body: object) => says(() => Response.json(body))

beforeEach(() => {
  worker.mockClear()
  studioEnvConfig.whiskers.internalToken = 'internal-token'
})
afterAll(() => {
  studioEnvConfig.whiskers.internalToken = original
  worker.mockRestore()
})

describe('the reviewer as whiskers describes it', () => {
  test('the checker, mentions, every held key and the bot’s handle reach the console', async () => {
    const report = {
      ...REVIEWER,
      botHandle: 'acme-cat',
      checker: { model: 'claude-haiku-5-5' },
      mention: {
        provider: 'openrouter',
        model: 'openai/gpt-6-luna',
        credentials: [{ name: 'OPENROUTER_API_KEY', isSet: false }],
        problems: ['add OPENROUTER_API_KEY'],
      },
      keys: [{ name: 'OPENAI_API_KEY', isSet: true }],
    }
    answers(report)
    expect(await reviewerInWhiskers()).toEqual(report)

    const result = { ...TEST, checks: [{ ...TEST, role: 'reviewer' }] }
    answers(result)
    expect(await testReviewerInWhiskers()).toEqual(result)
  })

  test('a whiskers from before they existed still answers', async () => {
    answers(REVIEWER)
    expect(await reviewerInWhiskers()).toEqual(REVIEWER)
    answers(TEST)
    expect(await testReviewerInWhiskers()).toEqual(TEST)
  })
})

describe('a whiskers that has no answer for studio', () => {
  test.each([
    ['is away', () => Promise.reject(new TypeError('Unable to connect'))],
    ['refuses', () => Response.json(REVIEWER, { status: 401 })],
    ['sends the page of a proxy', () => new Response('<html>bad gateway</html>')],
    ['says something else', () => Response.json({ status: 'ok' })],
  ])('is no failure of the console when it %s', async (_, respond) => {
    says(respond)
    expect(await reviewerInWhiskers()).toBeNull()
  })

  test('is not asked at all without the token both share', async () => {
    studioEnvConfig.whiskers.internalToken = ''
    answers(REVIEWER)
    expect(await reviewerInWhiskers()).toBeNull()
    expect(worker).not.toHaveBeenCalled()
  })

  test('is waited for so long and no longer, more patiently while it tries its models', async () => {
    const patience: number[] = []
    const timeout = spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      patience.push(ms)
      return AbortSignal.abort()
    })
    says(async (_, { signal }) => {
      signal?.throwIfAborted()
      return Response.json(REVIEWER)
    })
    expect([await reviewerInWhiskers(), await testReviewerInWhiskers()]).toEqual([null, null])
    expect(patience).toEqual([10_000, 120_000])
    timeout.mockRestore()
  })
})
