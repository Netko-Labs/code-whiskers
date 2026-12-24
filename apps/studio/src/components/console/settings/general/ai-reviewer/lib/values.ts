import {
  REVIEWER_EFFORTS,
  REVIEWER_PROVIDERS,
  type ReviewerCredentialName,
  type ReviewerSettings,
} from '@code-whiskers/studio-domain'
import type { ReviewerProvider } from '@/integrations/studio-api'
import type {
  CredentialMark,
  CredentialNames,
  ReviewerCredentialState,
  ReviewerField,
  ReviewerModelSpec,
  ReviewerNumberSpec,
  SelectOption,
} from './types'

export const INHERITED_SETTINGS: ReviewerSettings = {
  provider: null,
  model: null,
  verifyModel: null,
  mentionProvider: null,
  mentionModel: null,
  effort: null,
  maxTurns: null,
  maxBudgetUsd: null,
}

export const FIELD_LABEL: Record<ReviewerField, string> = {
  provider: 'Provider',
  model: 'Model',
  verifyModel: 'Checker model',
  mentionProvider: 'Mention provider',
  mentionModel: 'Mention model',
  effort: 'Effort',
  maxTurns: 'Turns',
  maxBudgetUsd: 'Budget',
}

/** Whose model ids each model field holds; they mean nothing to any other provider. */
export const MODEL_PROVIDER = {
  model: 'provider',
  mentionModel: 'mentionProvider',
} as const satisfies Partial<Record<ReviewerField, ReviewerField>>

export const PROVIDER_LABEL: Record<ReviewerProvider, string> = {
  openrouter: 'OpenRouter',
  'ai-gateway': 'Vercel AI Gateway',
  openai: 'OpenAI',
  claude: 'Claude Agent SDK',
}

export const PROVIDER_OPTIONS: SelectOption[] = REVIEWER_PROVIDERS.map((value) => ({
  value,
  label: PROVIDER_LABEL[value],
}))

export const EFFORT_OPTIONS: SelectOption[] = REVIEWER_EFFORTS.map((value) => ({
  value,
  label: value,
}))

export const REVIEW_MODEL: ReviewerModelSpec = {
  field: 'model',
  label: 'Model',
  description: 'Raises the findings',
  catalog: 'review',
}

export const CHECKER_MODEL: ReviewerModelSpec = {
  field: 'verifyModel',
  label: 'Checker model',
  description: 'Reads every finding again before it is posted',
  catalog: 'claude',
  offLabel: 'Off: findings post unchecked',
}

export const MENTION_MODEL: ReviewerModelSpec = {
  field: 'mentionModel',
  label: 'Model',
  description: 'Writes the reply, and the suggested change for a fix',
  catalog: 'mention',
}

export const NUMBER_FIELDS: ReviewerNumberSpec[] = [
  {
    field: 'maxTurns',
    label: 'Turns',
    description: 'How many files and searches one review may ask for before it has to answer',
    inputMode: 'numeric',
  },
  {
    field: 'maxBudgetUsd',
    label: 'Budget in USD',
    description: 'Per review. It fails rather than spend more',
    inputMode: 'decimal',
  },
]

export const CREDENTIAL_LABEL: CredentialNames = {
  OPENROUTER_API_KEY: 'OpenRouter',
  AI_GATEWAY_API_KEY: 'Vercel AI Gateway',
  OPENAI_API_KEY: 'OpenAI',
  ANTHROPIC_API_KEY: 'Anthropic',
}

export const CREDENTIAL_PROVIDER: Record<ReviewerCredentialName, ReviewerProvider> = {
  OPENROUTER_API_KEY: 'openrouter',
  AI_GATEWAY_API_KEY: 'ai-gateway',
  OPENAI_API_KEY: 'openai',
  ANTHROPIC_API_KEY: 'claude',
}

export const CREDENTIAL_MARK: Record<ReviewerCredentialState, CredentialMark> = {
  stored: { state: 'closed', tone: 'neutral' },
  env: { state: 'closed', tone: 'neutral' },
  needed: { state: 'open', tone: 'warning' },
  unset: { state: 'dashed', tone: 'neutral' },
}

export const TEST_ROLE_LABEL: Record<string, string> = {
  reviewer: 'Reviews',
  checker: 'Checker',
  mentions: 'Mentions and fixes',
}
