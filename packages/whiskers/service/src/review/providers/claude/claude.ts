import { existsSync } from 'node:fs'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { LlmReview, ReviewerStatus, WhiskersConfig } from '@code-whiskers/whiskers-domain'
import type { TokenTally } from '../../../shared/llm'
import {
  AGENT_CHUNK_CHARS,
  AGENT_CONCURRENCY,
  emptyCheckout,
  openCheckout,
  PROBE_MAX_TURNS,
  PROBE_TIMEOUT_MS,
  RULING_MAX_TURNS,
  RULING_TIMEOUT_MS,
} from '../agent'
import { PROBE_DIFF } from '../constants'
import { credentialPresence } from '../credentials'
import { envCredentials } from '../settings'
import type { ReviewerCredentials, ReviewProvider } from '../types'
import { CLAUDE_CREDENTIALS } from './constants'
import { hostClaudeBinary } from './executable'
import { openClaudeSession } from './session'
import type { ClaudeSessionSpec } from './types'

/** The Claude Agent SDK over a read-only checkout: three read tools, confined to the checkout. */
export function createClaudeProvider(
  config: WhiskersConfig = whiskersEnvConfig,
  values: ReviewerCredentials = envCredentials(),
): ReviewProvider {
  const review = config.review
  const host = hostClaudeBinary(review.claudeExecutable)
  const spec: ClaudeSessionSpec = {
    config: review,
    limits: review,
    binary: host.path,
    credentials: values,
  }

  const status = async (): Promise<ReviewerStatus> => {
    const credentials = credentialPresence(CLAUDE_CREDENTIALS, values)
    const problems = [
      !credentials.some((c) => c.isSet) && 'add ANTHROPIC_API_KEY in the AI reviewer settings',
      host.source === 'missing' && 'no Claude Code binary: set CLAUDE_CODE_EXECUTABLE or rebuild',
      host.source === 'env' &&
        host.path !== null &&
        !existsSync(host.path) &&
        'CLAUDE_CODE_EXECUTABLE points at a missing file',
    ].filter((problem): problem is string => typeof problem === 'string')
    return {
      provider: 'claude',
      model: review.model,
      isAgentic: true,
      credentials,
      executable: { name: 'claude', ...host },
      problems,
    }
  }

  const rule: ReviewProvider['rule'] = async (target, question, tokens) => {
    const limits = { maxTurns: RULING_MAX_TURNS, timeoutMs: RULING_TIMEOUT_MS }
    const session = await openClaudeSession({ ...spec, limits }, await openCheckout(target))
    try {
      return await session.rule(question, tokens)
    } finally {
      await session.close()
    }
  }

  /** `model` alone, on nothing worth a finding. */
  const probe = async (model: string, tokens: TokenTally): Promise<LlmReview> => {
    const probeSpec: ClaudeSessionSpec = {
      ...spec,
      config: { ...review, model, verifyModel: undefined },
      limits: { maxTurns: PROBE_MAX_TURNS, timeoutMs: PROBE_TIMEOUT_MS },
    }
    const session = await openClaudeSession(probeSpec, await emptyCheckout())
    try {
      return await session.review(PROBE_DIFF, '', tokens)
    } finally {
      await session.close()
    }
  }
  const { verifyModel } = review

  return {
    id: 'claude',
    model: review.model,
    isAgentic: true,
    checker: verifyModel
      ? { model: verifyModel, probe: (tokens) => probe(verifyModel, tokens) }
      : null,
    chunkChars: AGENT_CHUNK_CHARS,
    concurrency: AGENT_CONCURRENCY,
    open: async (target) => openClaudeSession(spec, await openCheckout(target)),
    probe: (tokens) => probe(review.model, tokens),
    ...(verifyModel && { rule }),
    status,
  }
}
