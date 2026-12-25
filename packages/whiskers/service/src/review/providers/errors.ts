import { REFUSED_KEY_ERROR_NAMES } from './constants'
import type { AskedModel, ProviderFailureKind, ProviderFailureOptions } from './types'

/**
 * A failure of the provider itself, not of one slice: it ends the whole attempt. Transient ones
 * (rate limits, overload) go to the review-level retry; permanent ones (a dead credential, an
 * unknown model) fail the review with this message as its summary.
 */
export class ReviewProviderError extends Error {
  readonly kind: ProviderFailureKind
  readonly retryAtMs: number | undefined

  constructor(message: string, { kind, retryAtMs, cause }: ProviderFailureOptions) {
    super(message, { cause })
    this.name = 'ReviewProviderError'
    this.kind = kind
    this.retryAtMs = retryAtMs
  }

  get isTransient(): boolean {
    return this.kind === 'transient'
  }
}

/** An agent's run on one slice that came to nothing, in our words: safe to show to anybody. */
export class AgentRunError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AgentRunError'
  }
}

/** The AI Gateway's own error for it carries no status, and is the same when there is no key. */
export const isRefusedKey = (error: unknown): boolean =>
  error instanceof Error && REFUSED_KEY_ERROR_NAMES.has(error.name)

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  if (isRefusedKey(error)) return 401
  const { statusCode, status } = error as Record<string, unknown>
  const code = statusCode ?? status
  return typeof code === 'number' ? code : undefined
}

/**
 * What the provider would answer to every slice alike, in our words: its own can quote the key.
 * A 400 or a 403 (a moderation flag, say) may be about this one slice, so it stays the slice's.
 */
function refusalOf(status: number | undefined, { credentials, model }: AskedModel) {
  if (status === 401) {
    const keys = credentials.join(' or ')
    return `the provider rejected the API key — check ${keys} in the AI reviewer settings`
  }
  if (status === 402) return 'the provider refused for billing — check the credit of its account'
  if (status === 404) {
    return `the provider does not know the model ${model} — check its id in the AI reviewer settings`
  }
  return undefined
}

/** Says such a refusal once, instead of N skipped sections and two more attempts. */
export function classifyApiError(error: unknown, asked: AskedModel): unknown {
  const refusal = refusalOf(statusOf(error), asked)
  return refusal ? new ReviewProviderError(refusal, { kind: 'permanent', cause: error }) : error
}
