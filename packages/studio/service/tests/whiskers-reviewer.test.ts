import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test'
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
const answers = (body: object) =>
  worker.mockImplementation((async () => Response.json(body)) as unknown as typeof fetch)

beforeAll(() => {
  studioEnvConfig.whiskers.internalToken = 'internal-token'
})
afterAll(() => {
  studioEnvConfig.whiskers.internalToken = original
  worker.mockRestore()
})

describe('the reviewer as whiskers describes it', () => {
  test('the checker, mentions and every held key reach the console', async () => {
    const report = {
      ...REVIEWER,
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
