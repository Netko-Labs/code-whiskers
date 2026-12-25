import {
  type LlmRecheck,
  LlmRecheckSchema,
  type LlmReview,
  LlmReviewSchema,
} from '@code-whiskers/whiskers-domain'
import { generateObject } from 'ai'
import { addCost, addUsage, repairText, type TokenTally } from '../../shared/llm'
import { RECHECK_SYSTEM, REVIEW_SYSTEM, reviewPrompt } from '../prompt'
import { repairReviewText } from '../repair'
import { PROBE_DIFF, SINGLE_SHOT_RETRY, SINGLE_SHOT_TIMEOUT_MS } from './constants'
import { credentialPresence } from './credentials'
import { classifyApiError } from './errors'
import type { CostMetadata, ReviewProvider, ReviewSession, SingleShotSpec } from './types'

/**
 * What the AI Gateway or OpenRouter says a call cost; null when a provider says nothing. On the
 * owner's own upstream key OpenRouter bills only its fee and names the real price beside it.
 */
export function reportedCostUsd(metadata: unknown): number | null {
  const { gateway, openrouter } = (metadata ?? {}) as CostMetadata
  const usage = openrouter?.usage
  const prices = [gateway?.cost, usage?.cost, usage?.costDetails?.upstreamInferenceCost]
    .map(Number)
    .filter((price) => price > 0)
  return prices.length > 0 ? Math.max(...prices) : null
}

/** One `generateObject` per question: what OpenRouter has always done, with the model swapped in. */
export function createSingleShotProvider(spec: SingleShotSpec): ReviewProvider {
  const callOptions = () => ({
    model: spec.languageModel(),
    abortSignal: AbortSignal.timeout(SINGLE_SHOT_TIMEOUT_MS),
    ...(spec.providerOptions ? { providerOptions: spec.providerOptions } : {}),
  })
  const refused = (error: unknown): never => {
    throw classifyApiError(error, spec)
  }

  const review = async (diff: string, context: string, tokens: TokenTally): Promise<LlmReview> => {
    const { object, usage, providerMetadata } = await generateObject({
      ...callOptions(),
      schema: LlmReviewSchema,
      system: REVIEW_SYSTEM,
      prompt: reviewPrompt(diff, context),
      repairText: repairReviewText,
    }).catch(refused)
    addUsage(tokens, usage)
    addCost(tokens, reportedCostUsd(providerMetadata))
    return object
  }

  const recheck = async (question: string, tokens: TokenTally): Promise<LlmRecheck> => {
    const { object, usage, providerMetadata } = await generateObject({
      ...callOptions(),
      schema: LlmRecheckSchema,
      system: RECHECK_SYSTEM,
      prompt: question,
      repairText,
    }).catch(refused)
    addUsage(tokens, usage)
    addCost(tokens, reportedCostUsd(providerMetadata))
    return object
  }
  const session: ReviewSession = {
    retry: SINGLE_SHOT_RETRY,
    review,
    recheck,
    close: async () => {},
  }

  return {
    id: spec.id,
    model: spec.model,
    isAgentic: false,
    checker: null,
    chunkChars: undefined,
    concurrency: undefined,
    open: async () => session,
    probe: (tokens) => review(PROBE_DIFF, '', tokens),
    status: async () => ({
      provider: spec.id,
      model: spec.model,
      isAgentic: false,
      credentials: credentialPresence(spec.credentials, spec.values),
      executable: null,
      problems: credentialPresence(spec.credentials, spec.values).some((c) => c.isSet)
        ? []
        : [
            `add ${spec.credentials.join(' or ')} in the AI reviewer settings — reviews fail without it`,
          ],
    }),
  }
}
