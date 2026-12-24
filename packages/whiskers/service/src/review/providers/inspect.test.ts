import { afterAll, afterEach, describe, expect, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { LlmReview, StudioReviewer } from '@code-whiskers/whiskers-domain'
import { createReviewProvider } from './factory'
import { mentionAnswerer, reportOf, testModels } from './inspect'
import { applyStudioReviewer } from './settings'
import type { MentionAnswerer, ReviewProvider } from './types'

const CLEAN: LlmReview = { findings: [], summary: 'fine', verdict: 'approve' }
const asked: string[] = []

const answers = (who: string, error?: string) => async () => {
  asked.push(who)
  if (error) throw new Error(error)
  return CLEAN
}

const reviewer = (patch: Partial<ReviewProvider> = {}): ReviewProvider => ({
  ...createReviewProvider(),
  id: 'claude',
  model: 'claude-big',
  isAgentic: true,
  checker: { model: 'claude-big', probe: answers('checker') },
  probe: answers('reviewer'),
  ...patch,
})
const mentions = (patch: Partial<MentionAnswerer> = {}): MentionAnswerer => ({
  provider: 'openrouter',
  model: 'acme/small',
  probe: answers('mentions'),
  ...patch,
})
const SAME = { provider: 'claude', model: 'claude-big' } as const

const resolved = (
  settings: Partial<StudioReviewer['settings']>,
  credentials: Record<string, string>,
) =>
  applyStudioReviewer(
    whiskersEnvConfig,
    {
      settings: {
        provider: 'claude',
        model: null,
        verifyModel: null,
        mentionProvider: 'openrouter',
        mentionModel: null,
        effort: null,
        maxTurns: null,
        maxBudgetUsd: null,
        ...settings,
      },
      credentials,
    },
    {},
  )

const fetchSpy = spyOn(globalThis, 'fetch')
afterEach(() => {
  asked.length = 0
  fetchSpy.mockReset()
})
afterAll(() => fetchSpy.mockRestore())

describe('testModels', () => {
  test('a failing mention model fails the test, though the reviewer answers', async () => {
    const broken = mentions({ probe: answers('mentions', 'No auth credentials found') })
    const result = await testModels(reviewer(), broken)
    expect(result).toMatchObject({
      provider: 'claude',
      model: 'claude-big',
      isOk: false,
      error: 'mentions (acme/small): No auth credentials found',
    })
    expect(result.checks.map(({ role, isOk }) => [role, isOk])).toEqual([
      ['reviewer', true],
      ['checker', true],
      ['mentions', false],
    ])
  })

  test('one provider and model is asked once, whatever it is used for', async () => {
    const result = await testModels(reviewer(), mentions(SAME))
    expect(asked).toEqual(['reviewer'])
    expect(result).toMatchObject({ isOk: true, error: null })
    expect(result.checks.map((one) => one.role)).toEqual(['reviewer', 'checker', 'mentions'])
  })

  test('a checker on another model answers for itself, while the reviewer still works', async () => {
    const checkerStarted = Promise.withResolvers<LlmReview>()
    const provider = reviewer({
      probe: () => checkerStarted.promise,
      checker: {
        model: 'claude-small',
        probe: async () => {
          checkerStarted.resolve(CLEAN)
          throw new Error('unknown model')
        },
      },
    })
    const result = await testModels(provider, mentions())
    expect(result.error).toBe('checker (claude-small): unknown model')
    expect(result.checks[0]?.isOk).toBe(true)
  })

  test('without a checker there is nothing to say about one', async () => {
    const { checks } = await testModels(reviewer({ checker: null }), mentions())
    expect(checks.map((one) => one.role)).toEqual(['reviewer', 'mentions'])
  })

  test('mentions are asked after all when only the agent around the same model is broken', async () => {
    const broken = reviewer({ probe: answers('reviewer', 'Claude Code binary not found') })
    const result = await testModels(broken, mentions(SAME))
    expect(asked).toEqual(['reviewer', 'mentions'])
    expect(result.error).toBe('Claude Code binary not found')
    expect(result.checks.at(-1)).toMatchObject({ role: 'mentions', isOk: true })
  })

  test('a plain provider that fails is not asked a second time, nor quoted twice', async () => {
    const plain = reviewer({
      ...SAME,
      isAgentic: false,
      checker: null,
      probe: answers('reviewer', 'Out of credit'),
    })
    const result = await testModels(plain, mentions(SAME))
    expect(asked).toEqual(['reviewer'])
    expect(result.error).toBe('Out of credit')
    expect(result.checks.every((one) => !one.isOk)).toBe(true)
  })
})

describe('reportOf', () => {
  test('a mention provider without its key is a problem, though reviews have theirs', async () => {
    const settings = resolved({}, { ANTHROPIC_API_KEY: 'sk-ant-secret' })
    const provider = createReviewProvider(settings.config, settings.credentials)
    const report = await reportOf(provider, settings)
    const missing =
      'add OPENROUTER_API_KEY in the AI reviewer settings — mentions and fixes fail without it'
    expect(report.problems).toContain(missing)
    expect(report.mention).toMatchObject({
      provider: 'openrouter',
      credentials: [{ name: 'OPENROUTER_API_KEY', isSet: false }],
      problems: [missing],
    })
    expect(report.checker).toEqual({ model: 'claude-sonnet-5-6' })
  })

  test('every key the worker holds is listed, used or not, and never its value', async () => {
    const keys = { ANTHROPIC_API_KEY: 'sk-ant-secret', OPENAI_API_KEY: 'sk-proj-secret' }
    const settings = resolved({ mentionProvider: 'claude', verifyModel: 'off' }, keys)
    const provider = createReviewProvider(settings.config, settings.credentials)
    const report = await reportOf(provider, settings)
    expect(report.keys).toEqual([
      { name: 'OPENROUTER_API_KEY', isSet: false },
      { name: 'AI_GATEWAY_API_KEY', isSet: false },
      { name: 'OPENAI_API_KEY', isSet: true },
      { name: 'ANTHROPIC_API_KEY', isSet: true },
    ])
    expect(report.checker).toBeNull()
    expect(JSON.stringify(report)).not.toContain('secret')
  })

  test('one missing key that serves both is said once', async () => {
    const settings = resolved({ provider: 'openai', mentionProvider: 'openai' }, {})
    const report = await reportOf(createReviewProvider(settings.config, {}), settings)
    expect(report.problems).toHaveLength(1)
    expect(report.mention.problems).toHaveLength(1)
  })
})

describe('mentionAnswerer', () => {
  test('without a key it fails saying which one to add, and calls nobody', async () => {
    const attempt = mentionAnswerer(resolved({}, {})).probe()
    await expect(attempt).rejects.toThrow('add OPENROUTER_API_KEY')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  test('with one it asks the model mentions are answered by', async () => {
    const calls: { url: string; body: { model?: string } }[] = []
    fetchSpy.mockImplementation((async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init.body)) })
      return Response.json({
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'claude-mentions',
        content: [{ type: 'text', text: 'ready' }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      })
    }) as unknown as typeof fetch)
    const settings = resolved(
      { provider: 'openai', mentionProvider: 'claude', mentionModel: 'claude-mentions' },
      { ANTHROPIC_API_KEY: 'sk-ant-test' },
    )
    await mentionAnswerer(settings).probe()
    expect(calls).toHaveLength(1)
    expect(calls[0]?.body.model).toBe('claude-mentions')
    expect(calls[0]?.url).toContain('api.anthropic.com')
  })

  test('a refused key that serves reviews and mentions is said once, never quoted', async () => {
    fetchSpy.mockImplementation((async () =>
      Response.json(
        { error: { message: 'Incorrect API key provided: sk-te***st' } },
        { status: 401 },
      )) as unknown as typeof fetch)
    const settings = resolved(
      { provider: 'openai', mentionProvider: 'openai', mentionModel: 'gpt-small' },
      { OPENAI_API_KEY: 'sk-test' },
    )
    const provider = createReviewProvider(settings.config, settings.credentials)
    const result = await testModels(provider, mentionAnswerer(settings))
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(result.checks.map(({ isOk }) => isOk)).toEqual([false, false])
    expect(result.error).toBe(
      'the provider rejected the API key — check OPENAI_API_KEY in the AI reviewer settings',
    )
  })
})
