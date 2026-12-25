import type {
  LlmRecheck,
  LlmReview,
  LlmRuling,
  ReviewerStatus,
  ReviewProviderId,
  SettingOrigin,
  WhiskersConfig,
} from '@code-whiskers/whiskers-domain'
import type { generateObject, LanguageModel } from 'ai'
import type { TokenTally } from '../../shared/llm'

/** The commit a review reads; an agentic provider checks it out, a single-shot one ignores it. */
export type ReviewCommit = {
  owner: string
  repo: string
  headSha: string
}

/** How a failed chunk is retried: an agent run is too slow to retry three times or to halve. */
export type ChunkRetryPolicy = {
  maxAttempts: number
  splitsOnTimeout: boolean
}

/**
 * One review's provider state (a checkout), released by `close`; answers are ungrounded. `recheck`
 * asks about all blockers of earlier rounds at once: of the checker, where there is one.
 */
export interface ReviewSession {
  retry: ChunkRetryPolicy
  review(diff: string, context: string, tokens: TokenTally): Promise<LlmReview>
  recheck(question: string, tokens: TokenTally): Promise<LlmRecheck>
  close(): Promise<void>
}

/** `close` ends the session if anybody opened it, and is no reason to open one. */
export type SessionOnDemand = {
  open: () => Promise<ReviewSession>
  close: () => Promise<void>
}

/** The second model that re-reads findings before they post. */
export interface ReviewChecker {
  model: string
  probe(tokens: TokenTally): Promise<LlmReview>
}

/** `rule` is the checker's answer about one disputed finding, absent where there is no checker. */
export interface ReviewProvider {
  id: ReviewProviderId
  model: string
  isAgentic: boolean
  checker: ReviewChecker | null
  chunkChars: number | undefined
  concurrency: number | undefined
  open(target: ReviewCommit): Promise<ReviewSession>
  probe(tokens: TokenTally): Promise<LlmReview>
  rule?(target: ReviewCommit, question: string, tokens: TokenTally): Promise<LlmRuling>
  status(): Promise<ReviewerStatus>
}

/** Whoever answers mentions, as far as a test needs to know it. */
export type MentionAnswerer = {
  provider: ReviewProviderId
  model: string
  probe: () => Promise<unknown>
}

export type ProviderFailureKind = 'transient' | 'permanent'

export type ProviderFailureOptions = {
  kind: ProviderFailureKind
  retryAtMs?: number
  cause?: unknown
}

/** What a refusal names: the model that was asked, and the credentials it was asked with. */
export type AskedModel = Pick<SingleShotSpec, 'credentials' | 'model'>

export type ProviderOptions = NonNullable<Parameters<typeof generateObject>[0]['providerOptions']>

export type SingleShotSpec = {
  id: ReviewProviderId
  model: string
  languageModel: () => LanguageModel
  providerOptions: ProviderOptions | undefined
  credentials: readonly string[]
  values: ReviewerCredentials
}

/** Where the providers that name a price put it in a call's metadata. */
export type CostMetadata = {
  gateway?: { cost?: unknown }
  openrouter?: { usage?: { cost?: unknown; costDetails?: { upstreamInferenceCost?: unknown } } }
}

/** Credential name → value, studio's over the worker's env. Never logged, never returned. */
export type ReviewerCredentials = Readonly<Record<string, string>>

export type ResolvedReviewer = {
  config: WhiskersConfig
  credentials: ReviewerCredentials
}

export type OriginReason = Pick<SettingOrigin, 'source' | 'variable'>
