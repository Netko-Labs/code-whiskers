import type {
  HookCallback,
  SDKAssistantMessageError,
  SDKRateLimitInfo,
  SDKResultMessage,
} from '@anthropic-ai/claude-agent-sdk'
import type { LlmRuling, ReviewerStatus, WhiskersConfig } from '@code-whiskers/whiskers-domain'
import type { TokenTally } from '../../../shared/llm'
import type { CheckoutDir } from '../agent'
import type { ReviewerCredentials, ReviewSession } from '../types'

export type ClaudeRunInput = {
  cwd: string
  env: Record<string, string>
  systemPrompt: string
  config: Pick<WhiskersConfig['review'], 'model' | 'effort' | 'maxTurns' | 'maxBudgetUsd'>
  executable: string | null
  abortController: AbortController
  guard: HookCallback
  stderr: (text: string) => void
  outputSchema?: Record<string, unknown>
}

export type ReviewSlice = {
  diff: string
  context: string
}

/** One agent run: the review itself, or the checker on its findings or on a disputed one. */
export type AgentCall = {
  prompt: string
  systemPrompt: string
  model: string
  outputSchema?: Record<string, unknown>
}

export interface ClaudeSession extends ReviewSession {
  rule(question: string, tokens: TokenTally): Promise<LlmRuling>
}

export type ClaudeSessionSpec = {
  config: WhiskersConfig['review']
  limits: Pick<WhiskersConfig['review'], 'maxTurns' | 'timeoutMs'>
  binary: string | null
  credentials: ReviewerCredentials
}

/** What every run of one review shares; ending the review aborts all its `controllers`. */
export type SessionScope = {
  spec: ClaudeSessionSpec
  checkout: CheckoutDir
  configDir: string
  controllers: Set<AbortController>
}

/** What a run told us before it ended, folded message by message. */
export type ClaudeRunState = {
  result: SDKResultMessage | null
  assistantError: SDKAssistantMessageError | null
  rateLimit: SDKRateLimitInfo | null
  isUnguarded: boolean
}

export type ResolvedExecutable = Pick<NonNullable<ReviewerStatus['executable']>, 'path' | 'source'>

export type ExecutableLookup = {
  configured: string | undefined
  mainDir: string
  exists: (path: string) => boolean
}
