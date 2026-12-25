import { describe, expect, test } from 'bun:test'
import { INHERITED_REVIEWER_SETTINGS } from '@code-whiskers/studio-domain'
import type { InstanceReviewer, ReviewerCredentialName } from '@/integrations/studio-api'
import { CHECKER_MODEL, MENTION_MODEL, REVIEW_MODEL } from '../values'
import {
  activeProviders,
  agentLimitsText,
  catalogProviderOf,
  checksOf,
  credentialSummaries,
  credentialText,
  draftFrom,
  inheritedOf,
  matchesModel,
  modelSummary,
  otherKeysText,
  parseDraft,
  updateFrom,
  withEdit,
} from '.'

const origin = (value: string | null, source: 'console' | 'env' | 'default' | 'reviewer') => ({
  value,
  source,
  variable: null,
})
const number = (value: number | null) => ({ value, source: 'default' as const, variable: null })

const reviewer = (overrides: Partial<InstanceReviewer> = {}): InstanceReviewer => ({
  provider: 'claude',
  model: 'claude-sonnet-5-6',
  isAgentic: true,
  credentials: [{ name: 'ANTHROPIC_API_KEY', isSet: false }],
  executable: null,
  problems: [],
  ...overrides,
})

const presence = (name: ReviewerCredentialName, isSet = false, isReadable = isSet) => ({
  name,
  isSet,
  isReadable,
  updatedAt: null,
})

describe('parseDraft', () => {
  test('empty fields inherit and numbers parse', () => {
    const draft = { ...draftFrom(), provider: 'claude', maxTurns: ' 12 ', model: '  ' }
    expect(parseDraft(draft).settings).toMatchObject({
      provider: 'claude',
      model: null,
      maxTurns: 12,
      maxBudgetUsd: null,
    })
  })

  test('names the field studio would refuse', () => {
    expect(parseDraft({ ...draftFrom(), maxTurns: 'lots' }).error).toStartWith('Turns:')
  })

  test('round-trips saved settings', () => {
    const saved = parseDraft({ ...draftFrom(), effort: 'high', maxBudgetUsd: '0.5' }).settings
    expect(saved && draftFrom(saved)).toMatchObject({ effort: 'high', maxBudgetUsd: '0.5' })
  })
})

describe('withEdit', () => {
  const saved = { ...draftFrom(), provider: 'claude', model: 'claude-opus-5-6' }

  test('another provider lets go of the model that was named for the last one', () => {
    const edits = withEdit({ effort: 'high' }, saved, 'provider', 'openai')
    expect(edits).toEqual({ effort: 'high', provider: 'openai', model: '' })
    expect(withEdit({}, saved, 'mentionProvider', 'openai')).toEqual({
      mentionProvider: 'openai',
      mentionModel: '',
    })
  })

  test('going back to the saved provider brings its model back', () => {
    const edits = withEdit({ effort: 'high' }, saved, 'provider', 'openai')
    expect(withEdit(edits, saved, 'provider', 'claude')).toEqual({ effort: 'high' })
  })

  test('any other field changes alone', () => {
    expect(withEdit({ provider: 'openai', model: '' }, saved, 'model', 'gpt')).toEqual({
      provider: 'openai',
      model: 'gpt',
    })
  })
})

describe('updateFrom', () => {
  const saved = { ...INHERITED_REVIEWER_SETTINGS, provider: 'claude', effort: 'high' } as const

  test('sends what was edited, so nobody else’s change is undone with it', () => {
    expect(updateFrom({ ...saved, maxTurns: 12 }, saved)).toEqual({ maxTurns: 12 })
    expect(updateFrom({ ...saved, effort: null }, saved)).toEqual({ effort: null })
  })

  test('a model goes with the provider it was picked from, and the other way round', () => {
    expect(updateFrom({ ...saved, model: 'claude-opus-5-6' }, saved)).toEqual({
      provider: 'claude',
      model: 'claude-opus-5-6',
    })
    expect(updateFrom({ ...saved, mentionProvider: 'openai' }, saved)).toEqual({
      mentionProvider: 'openai',
      mentionModel: null,
    })
  })
})

describe('activeProviders', () => {
  const inherited = reviewer({
    provider: 'openrouter',
    origins: {
      provider: origin('claude', 'env'),
      model: origin('m', 'env'),
      verifyModel: origin(null, 'default'),
      mentionProvider: origin('openai', 'env'),
      mentionModel: origin('m', 'env'),
      effort: origin('high', 'default'),
      maxTurns: number(40),
      maxBudgetUsd: number(null),
    },
  })

  test('the draft decides, and an empty field runs on what the worker inherits', () => {
    expect(activeProviders({ provider: '', mentionProvider: '' }, inherited)).toEqual({
      review: 'claude',
      mention: 'openai',
    })
    expect(activeProviders({ provider: 'openai', mentionProvider: '' }, inherited).review).toBe(
      'openai',
    )
  })

  test('a silent worker leaves it unknown instead of guessing', () => {
    expect(activeProviders({ provider: '', mentionProvider: '' }, undefined)).toEqual({
      review: null,
      mention: null,
    })
  })

  test('only a value the console did not set is offered as the inherited one', () => {
    expect(inheritedOf({ origin: origin('claude', 'env') })).toBe('claude')
    expect(inheritedOf({ origin: origin('claude', 'console') })).toBeNull()
    expect(inheritedOf({ origin: undefined })).toBeNull()
  })

  test('each model searches the list of whoever runs it', () => {
    const providers = { review: 'openai', mention: 'openrouter' } as const
    expect(catalogProviderOf(REVIEW_MODEL, providers)).toBe('openai')
    expect(catalogProviderOf(MENTION_MODEL, providers)).toBe('openrouter')
    expect(catalogProviderOf(CHECKER_MODEL, providers)).toBe('claude')
  })

  test('the folded agent limits say what is in force', () => {
    const draft = { effort: '', maxTurns: '12', maxBudgetUsd: '' }
    expect(agentLimitsText(draft, inherited)).toBe('high effort · 12 turns · no budget')
    expect(agentLimitsText({ ...draft, maxBudgetUsd: '0.5' }, inherited)).toEndWith(
      '$0.50 a review',
    )
    expect(agentLimitsText({ ...draft, maxTurns: '' }, undefined)).toBe('')
  })
})

describe('credentialSummaries', () => {
  const credentials = [
    presence('ANTHROPIC_API_KEY'),
    presence('OPENAI_API_KEY'),
    presence('OPENROUTER_API_KEY', true),
    presence('AI_GATEWAY_API_KEY'),
  ]
  const worker = reviewer({
    keys: [
      { name: 'ANTHROPIC_API_KEY', isSet: false },
      { name: 'AI_GATEWAY_API_KEY', isSet: true },
    ],
  })
  const summaries = credentialSummaries(credentials, worker, {
    review: 'claude',
    mention: 'claude',
  })
  const stateOf = (name: ReviewerCredentialName) =>
    summaries.find(({ credential }) => credential.name === name)?.state

  test('a key someone waits for is needed; one nobody uses is just not set', () => {
    expect(stateOf('ANTHROPIC_API_KEY')).toBe('needed')
    expect(stateOf('OPENAI_API_KEY')).toBe('unset')
    expect(stateOf('OPENROUTER_API_KEY')).toBe('stored')
    expect(stateOf('AI_GATEWAY_API_KEY')).toBe('env')
  })

  test('a missing key says what stops without it', () => {
    expect(summaries.slice(0, 1).map(credentialText)).toEqual([
      'Missing: reviews, mentions and fixes stop',
    ])
  })

  test('one stored under another ENCRYPTION_KEY has to come again, whatever the env holds', () => {
    const lost = [presence('AI_GATEWAY_API_KEY', true, false)]
    const providers = { review: 'openrouter', mention: 'openrouter' } as const
    const summaries = credentialSummaries(lost, worker, providers)

    expect(summaries.map(credentialText)).toEqual([
      'Stored under another ENCRYPTION_KEY: paste it again',
    ])
    expect(otherKeysText(summaries)).toBe('None stored here')
  })

  test('the folded keys name the ones that are set', () => {
    expect(otherKeysText(summaries)).toBe('OpenRouter, Vercel AI Gateway set')
    expect(otherKeysText(summaries.slice(0, 2))).toBe('None stored here')
  })
})

describe('checksOf', () => {
  const answer = { provider: 'claude', model: 'sonnet', isOk: true, latencyMs: 1234, error: null }

  test('every model that was asked answers for itself', () => {
    const checks = [
      { ...answer, role: 'reviewer' },
      { ...answer, role: 'mentions', isOk: false, error: 'no key' },
    ]
    expect(checksOf({ ...answer, isOk: false, checks })).toEqual([
      { role: 'Reviews', isOk: true, text: 'sonnet answered in 1.2 s' },
      { role: 'Mentions and fixes', isOk: false, text: 'sonnet: no key' },
    ])
  })

  test('an older worker answers for the reviewer alone', () => {
    expect(checksOf(answer).map(({ role }) => role)).toEqual(['Reviews'])
  })
})

describe('model search', () => {
  const haiku = {
    id: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    releaseDate: '2026-10-07',
    context: 1_000_000,
    inputCost: 0.1,
    outputCost: 0.5,
    tier: { contextOver: 100_000, inputCost: 0.5, outputCost: 2.5 },
    isReasoning: true,
    hasTools: true,
    isDeprecated: false,
  }

  test('the summary carries context, price and the dearer tier, and breaks only between them', () => {
    const lines = modelSummary(haiku).split(' ')
    expect(lines.map((line) => line.replaceAll('\u00a0', ' '))).toEqual([
      '1M context ·',
      '$0.1 / $0.5 per M ·',
      '$0.5 / $2.5 past 100k',
    ])
  })

  test.each([
    [1_048_576, '1.05M context'],
    [4_194_304, '4.19M context'],
    [262_144, '262k context'],
  ])('a context of %p tokens reads %p', (context, words) => {
    const summary = modelSummary({ ...haiku, context, inputCost: null, tier: null })
    expect(summary.replaceAll('\u00a0', ' ')).toBe(words)
  })

  test('matches id or name, any case', () => {
    expect(matchesModel(haiku, 'HAIKU 5')).toBe(true)
    expect(matchesModel(haiku, 'claude-haiku')).toBe(true)
    expect(matchesModel(haiku, 'opus')).toBe(false)
  })
})
