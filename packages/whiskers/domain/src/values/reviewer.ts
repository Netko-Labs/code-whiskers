export const REVIEW_PROVIDERS = ['openrouter', 'ai-gateway', 'openai', 'claude'] as const

/** Who asks a model for something: raising findings, re-checking them, answering people. */
export const REVIEWER_ROLES = ['reviewer', 'checker', 'mentions'] as const

export const REVIEW_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const

export const DEFAULT_REVIEW_MODELS = {
  openrouter: 'openai/gpt-6-luna',
  'ai-gateway': 'openai/gpt-6-luna',
  openai: 'gpt-6-luna',
  claude: 'claude-sonnet-5-6',
} as const satisfies Record<(typeof REVIEW_PROVIDERS)[number], string>

/**
 * The model that re-checks each finding in the checkout before it is posted. Agentic providers
 * only; what each pairing measured is in the README under Reviews.
 */
export const DEFAULT_VERIFY_MODELS: Partial<Record<(typeof REVIEW_PROVIDERS)[number], string>> = {
  claude: 'claude-sonnet-5-6',
}

/** Credentials each provider can authenticate with; any one of them is enough. */
export const REVIEW_PROVIDER_CREDENTIALS = {
  openrouter: ['OPENROUTER_API_KEY'],
  'ai-gateway': ['AI_GATEWAY_API_KEY'],
  openai: ['OPENAI_API_KEY'],
  claude: ['ANTHROPIC_API_KEY'],
} as const satisfies Record<(typeof REVIEW_PROVIDERS)[number], readonly string[]>

export const REVIEW_CREDENTIAL_NAMES = [
  ...new Set(Object.values(REVIEW_PROVIDER_CREDENTIALS).flat()),
] as readonly string[]
