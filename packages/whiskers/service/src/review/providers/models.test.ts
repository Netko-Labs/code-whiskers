import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { DEFAULT_REVIEW_MODELS, LlmFixSchema } from '@code-whiskers/whiskers-domain'
import { generateObject, generateText } from 'ai'
import { NO_ANSWER } from '../../mentions/constants'
import { answerFrom } from '../../mentions/utils'
import { languageModelOf } from './models'

const fetchSpy = spyOn(globalThis, 'fetch')
const claude = () =>
  languageModelOf('claude', DEFAULT_REVIEW_MODELS.claude, whiskersEnvConfig, {
    ANTHROPIC_API_KEY: 'sk-ant-test',
  })

function answerWith(text: string, stopReason: string) {
  const sent: Record<string, unknown>[] = []
  const reply = async (_url: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)))
    return Response.json({
      type: 'message',
      id: 'msg_1',
      role: 'assistant',
      model: DEFAULT_REVIEW_MODELS.claude,
      content: [{ type: 'text', text }],
      stop_reason: stopReason,
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 5 },
    })
  }
  fetchSpy.mockImplementation(reply as unknown as typeof fetch)
  return sent
}

afterEach(() => {
  fetchSpy.mockReset()
})

describe('the default Claude model over the Messages API', () => {
  test('a fix reply sends nothing Sonnet 5.6 refuses', async () => {
    const fix = { explanation: 'Guard the null.', suggestion: 'if (!user) return' }
    const sent = answerWith(JSON.stringify(fix), 'end_turn')
    const { object } = await generateObject({
      model: claude(),
      schema: LlmFixSchema,
      system: 'fix it',
      prompt: 'excerpt',
    })
    expect(object).toEqual(fix)
    const [body] = sent
    expect(body?.model).toBe('claude-sonnet-5-6')
    expect(body).toHaveProperty('output_config.format.type', 'json_schema')
    for (const refused of ['tool_choice', 'temperature', 'top_p', 'top_k', 'thinking']) {
      expect(body).not.toHaveProperty(refused)
    }
  })

  test('a refusal is told apart from an answer, even with half a sentence in it', async () => {
    answerWith('The token is read from', 'refusal')
    const refused = await generateText({ model: claude(), prompt: 'why?' })
    expect(answerFrom(refused.text, refused.finishReason)).toBe(NO_ANSWER)

    answerWith('`auth.ts:12` reads it before the guard.', 'end_turn')
    const answered = await generateText({ model: claude(), prompt: 'why?' })
    expect(answerFrom(answered.text, answered.finishReason)).toBe(
      '`auth.ts:12` reads it before the guard.',
    )
  })
})
