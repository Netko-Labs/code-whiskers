import { describe, expect, test } from 'bun:test'
import {
  mentionConfigFrom,
  reviewConfigFrom,
  whiskersEnvConfig,
} from '@code-whiskers/whiskers-config'
import {
  DEFAULT_REVIEW_MODELS,
  DEFAULT_VERIFY_MODELS,
  type ReviewerOrigins,
  type StudioReviewer,
} from '@code-whiskers/whiskers-domain'
import { reviewerOriginsFrom } from './origins'

const INHERIT: StudioReviewer['settings'] = {
  provider: null,
  model: null,
  verifyModel: null,
  mentionProvider: null,
  mentionModel: null,
  effort: null,
  maxTurns: null,
  maxBudgetUsd: null,
}

const originsOf = (
  env: NodeJS.ProcessEnv,
  settings: Partial<StudioReviewer['settings']> | null,
): ReviewerOrigins =>
  reviewerOriginsFrom(
    { ...whiskersEnvConfig, review: reviewConfigFrom(env), mention: mentionConfigFrom(env) },
    settings && { settings: { ...INHERIT, ...settings }, credentials: {} },
    env,
  )

const ENVS: NodeJS.ProcessEnv[] = [
  {},
  { REVIEW_MODEL: 'env/review', REVIEW_VERIFY_MODEL: 'env/check' },
  { OPENROUTER_MODEL: 'env/legacy', REVIEW_MODEL: 'env/review' },
  { REVIEW_PROVIDER: 'claude', REVIEW_MODEL: 'env-claude', MENTION_MODEL: 'env/mention' },
  { REVIEW_PROVIDER: 'claude', MENTION_PROVIDER: 'claude', REVIEW_MODEL: 'env-claude' },
  { REVIEW_PROVIDER: 'openai', MENTION_PROVIDER: 'ai-gateway', OPENROUTER_MODEL: 'env/legacy' },
  { REVIEW_AGENT_EFFORT: 'high', REVIEW_AGENT_MAX_TURNS: '12', REVIEW_AGENT_MAX_BUDGET_USD: '2' },
]
const CONSOLES: (Partial<StudioReviewer['settings']> | null)[] = [
  null,
  {},
  { provider: 'claude' },
  { provider: 'openrouter', model: 'ui/review' },
  { provider: 'claude', model: 'ui-claude', verifyModel: 'ui-check', mentionProvider: 'claude' },
  { mentionProvider: 'openai' },
  { mentionProvider: 'openai', mentionModel: 'ui-mention' },
  { effort: 'low', maxTurns: 7, maxBudgetUsd: 1 },
]
const DEFAULTS = {
  provider: 'openrouter',
  mentionProvider: 'openrouter',
  effort: 'medium',
  maxTurns: 40,
  maxBudgetUsd: null,
} as const

describe('reviewerOriginsFrom', () => {
  test('whoever it names really holds the value in force, for every mix of console and env', () => {
    for (const env of ENVS) {
      for (const settings of CONSOLES) {
        const origins = originsOf(env, settings)
        const defaults: Record<keyof ReviewerOrigins, unknown> = {
          ...DEFAULTS,
          model: DEFAULT_REVIEW_MODELS[origins.provider.value as 'claude'],
          verifyModel: DEFAULT_VERIFY_MODELS[origins.provider.value as 'claude'] ?? null,
          mentionModel: DEFAULT_REVIEW_MODELS[origins.mentionProvider.value as 'claude'],
        }
        for (const [name, origin] of Object.entries(origins)) {
          const field = name as keyof ReviewerOrigins
          const held = {
            console: settings?.[field],
            env: origin.variable && env[origin.variable],
            default: defaults[field],
            reviewer: origins.model.value,
          }[origin.source]
          const at = JSON.stringify({ env, settings, field, origin })
          expect(`${at} ${origin.value}`).toBe(`${at} ${held}`)
          if (origin.variable) expect(env[origin.variable]).toBeTruthy()
        }
      }
    }
  })

  test('a provider picked in the console leaves the env model behind, and says which one', () => {
    const { provider, model } = originsOf({ REVIEW_MODEL: 'env/review' }, { provider: 'claude' })
    expect(provider).toEqual({ value: 'claude', source: 'console', variable: null })
    expect(model).toEqual({
      value: 'claude-sonnet-5-6',
      source: 'default',
      variable: 'REVIEW_MODEL',
    })
  })

  test('a checker switched off in the console is off because of the console', () => {
    const { verifyModel } = originsOf({ REVIEW_PROVIDER: 'claude' }, { verifyModel: 'off' })
    expect(verifyModel).toEqual({ value: null, source: 'console', variable: null })
  })
})
