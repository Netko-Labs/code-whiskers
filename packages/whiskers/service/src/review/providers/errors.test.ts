import { afterAll, afterEach, describe, expect, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { LlmReview, ReviewProviderId } from '@code-whiskers/whiskers-domain'
import { createTokenTally } from '../../shared/llm'
import { reviewChunks } from '../outcome'
import { retryDelayFor } from '../retry'
import { createReviewProvider } from './factory'
import { sessionOnDemand } from './on-demand'
import type { ReviewerCredentials } from './types'

const PUSH = { owner: 'acme', repo: 'web', headSha: 'a'.repeat(40) }
const SECTIONS = ['diff --git a/a.ts b/a.ts\n+a\n', 'diff --git a/b.ts b/b.ts\n+b\n']
const CLEAN: LlmReview = { findings: [], summary: 'fine', verdict: 'approve' }
const KEYS: ReviewerCredentials = {
  OPENAI_API_KEY: 'sk-secret',
  OPENROUTER_API_KEY: 'sk-or-secret',
  AI_GATEWAY_API_KEY: 'vck-secret',
}

const fetchSpy = spyOn(globalThis, 'fetch')
const { NODE_ENV } = process.env
afterEach(() => {
  process.env.NODE_ENV = NODE_ENV
  fetchSpy.mockReset()
})
afterAll(() => fetchSpy.mockRestore())

const refuse =
  (status: number, message: string, type = '') =>
  () =>
    Response.json({ error: { message, type } }, { status })
const refuseKey = refuse(401, 'Incorrect API key provided: sk-sec***ret', 'authentication_error')

const answer = () =>
  Response.json({
    id: 'chat',
    model: 'some/model',
    created: 1,
    object: 'chat.completion',
    choices: [
      {
        index: 0,
        finish_reason: 'stop',
        message: { role: 'assistant', content: JSON.stringify(CLEAN) },
      },
    ],
    usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
  })

const network = (respond: () => Response) => (async () => respond()) as unknown as typeof fetch

function review(id: ReviewProviderId) {
  const config = {
    ...whiskersEnvConfig,
    review: { ...whiskersEnvConfig.review, provider: id, model: 'some/model' },
    openai: { apiKey: KEYS.OPENAI_API_KEY ?? '' },
    openrouter: { ...whiskersEnvConfig.openrouter, apiKey: KEYS.OPENROUTER_API_KEY ?? '' },
    aiGateway: { apiKey: KEYS.AI_GATEWAY_API_KEY ?? '' },
  }
  const session = sessionOnDemand(createReviewProvider(config, KEYS), PUSH)
  return reviewChunks(session, SECTIONS, '', createTokenTally())
}

const failureOf = (id: ReviewProviderId) =>
  review(id).then(
    () => null,
    (error: Error) => error,
  )

describe('what the provider refuses for every section', () => {
  test.each([
    ['openai', 'OPENAI_API_KEY'],
    ['openrouter', 'OPENROUTER_API_KEY'],
    ['ai-gateway', 'AI_GATEWAY_API_KEY'],
  ] as const)('%s: a refused key ends the review at once, naming %s', async (id, name) => {
    fetchSpy.mockImplementation(network(refuseKey))
    const error = await failureOf(id)
    expect(error?.message).toBe(
      `the provider rejected the API key — check ${name} in the AI reviewer settings`,
    )
    expect(retryDelayFor(error, 0)).toBeUndefined()
  })

  test('the gateway’s refused key is known in production too, where it has another name', async () => {
    process.env.NODE_ENV = 'production'
    fetchSpy.mockImplementation(network(refuseKey))
    expect((await failureOf('ai-gateway'))?.message).toContain('check AI_GATEWAY_API_KEY')
  })

  test('a gateway refusal that is not about the key fails its sections, not the review', async () => {
    process.env.NODE_ENV = 'production'
    fetchSpy.mockImplementation(network(refuse(400, 'Too long', 'invalid_request_error')))
    expect(await failureOf('ai-gateway')).toBeNull()
    const outcomes = await review('ai-gateway')
    expect(outcomes.map((one) => one.failed)).toEqual([['a.ts'], ['b.ts']])
  })

  test('an empty account and an unknown model say so', async () => {
    fetchSpy.mockImplementation(network(refuse(402, 'Insufficient credits')))
    expect((await failureOf('openrouter'))?.message).toBe(
      'the provider refused for billing — check the credit of its account',
    )
    fetchSpy.mockImplementation(network(refuse(404, 'No such model')))
    expect((await failureOf('openai'))?.message).toBe(
      'the provider does not know the model some/model — check its id in the AI reviewer settings',
    )
  })
})

test.each([400, 403])('a %p may be about one section: the others still count', async (status) => {
  fetchSpy.mockImplementationOnce(network(refuse(status, 'Your input was flagged')))
  fetchSpy.mockImplementation(network(answer))
  const outcomes = await review('openrouter')
  expect(outcomes.map((one) => one.reviewed)).toEqual([0, 1])
})
