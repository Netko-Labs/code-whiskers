import { afterAll, afterEach, describe, expect, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { createTokenTally } from '../../shared/llm'
import { RECHECK_SYSTEM } from '../prompt'
import { createReviewProvider } from './factory'

const fetchSpy = spyOn(globalThis, 'fetch')
afterEach(() => {
  fetchSpy.mockReset()
})
afterAll(() => fetchSpy.mockRestore())

/** What the model is sent, once it answers `content` to everything. */
function answerWith(content: string) {
  const sent: { messages: { role: string; content: unknown }[] }[] = []
  const reply = async (_url: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)))
    return Response.json({
      id: 'chat',
      model: 'some/model',
      created: 1,
      object: 'chat.completion',
      choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
      usage: { prompt_tokens: 40, completion_tokens: 2, total_tokens: 42 },
    })
  }
  fetchSpy.mockImplementation(reply as unknown as typeof fetch)
  return sent
}

const PUSH = { owner: 'acme', repo: 'web', headSha: 'a'.repeat(40) }
const session = () => {
  const { review, openrouter } = whiskersEnvConfig
  const config = {
    ...whiskersEnvConfig,
    review: { ...review, provider: 'openrouter' as const, model: 'some/model' },
    openrouter: { ...openrouter, apiKey: 'sk-or-secret' },
  }
  return createReviewProvider(config, { OPENROUTER_API_KEY: 'sk-or-secret' }).open(PUSH)
}

describe('a provider without a checker', () => {
  const nothing = { file: null, line: null, evidence: null }

  test('is asked about all blockers of earlier rounds in one call', async () => {
    const rulings = [
      { blocker: 1, ruling: 'open', reason: 'No limit on attempts.', ...nothing },
      { blocker: 2, ruling: 'fixed', reason: 'Rounded.', file: 'a.ts', line: 3, evidence: 'x()' },
    ]
    const sent = answerWith(JSON.stringify({ rulings }))
    const tokens = createTokenTally()
    const answer = await (await session()).recheck('Blockers of earlier rounds: 2.', tokens)
    expect(answer.rulings).toEqual(rulings as typeof answer.rulings)
    expect(tokens).toMatchObject({ input: 40, output: 2 })
    expect(sent).toHaveLength(1)
    const [system, user] = sent[0]?.messages ?? []
    expect(system).toMatchObject({ role: 'system', content: [{ text: RECHECK_SYSTEM }] })
    expect(JSON.stringify(user)).toContain('Blockers of earlier rounds: 2.')
  })

  test('settles nothing with an answer in words of its own', async () => {
    const odd = [{ blocker: '1', ruling: 'resolved', reason: 'Looks good.' }, { ruling: 'fixed' }]
    answerWith(`Here you go:\n\`\`\`json\n${JSON.stringify({ rulings: odd })}\n\`\`\``)
    const { rulings } = await (await session()).recheck('?', createTokenTally())
    expect(rulings).toMatchObject([
      { blocker: 1, ruling: 'open', ...nothing },
      { blocker: 0, ruling: 'fixed', ...nothing },
    ])
  })

  test('loses one odd ruling, not those beside it', async () => {
    const proven = { blocker: 1, ruling: 'fixed', reason: 'Rounded.', file: 'a.ts', line: 3 }
    const odd = { blocker: 2, ruling: 'fixed', reason: null, file: ['a.ts'], evidence: ['x', 'y'] }
    answerWith(JSON.stringify({ rulings: [{ ...proven, evidence: 'x()' }, odd] }))
    const { rulings } = await (await session()).recheck('?', createTokenTally())
    expect(rulings).toMatchObject([
      { ...proven, evidence: 'x()' },
      { blocker: 2, reason: '', ...nothing },
    ])
  })
})
