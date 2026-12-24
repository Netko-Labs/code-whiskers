import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type {
  ReviewerOrigins,
  StudioReviewer,
  WhiskersConfig,
} from '@code-whiskers/whiskers-domain'
import { applyStudioReviewer, studioReviewer } from './settings'
import type { OriginReason } from './types'

/**
 * Where each value `applyStudioReviewer` settles on comes from. The values are read off its answer,
 * so only the reason is worked out here, by the same rules: a provider picked in the console drops
 * the env's models, which name the env's provider.
 */
export function reviewerOriginsFrom(
  base: WhiskersConfig,
  studio: StudioReviewer | null,
  env: NodeJS.ProcessEnv = process.env,
): ReviewerOrigins {
  const { review, mention } = applyStudioReviewer(base, studio, env).config
  const settings = studio?.settings
  const firstSet = (...names: string[]) => names.find((name) => env[name]?.trim()) ?? null
  const originOf = (stored: unknown, variable: string | null, isEnvUsed = true): OriginReason => ({
    source: (stored ?? null) !== null ? 'console' : variable && isEnvUsed ? 'env' : 'default',
    variable,
  })

  const isSwitched = review.provider !== base.review.provider
  const isMentionSwitched = mention.provider !== base.mention.provider
  const isMentionOnReview =
    mention.provider === review.provider && (!!settings?.model || isMentionSwitched)
  const mentionVariable = firstSet(
    'MENTION_MODEL',
    ...(base.mention.provider === 'openrouter' ? ['OPENROUTER_MODEL'] : []),
    ...(base.mention.provider === base.review.provider ? ['REVIEW_MODEL'] : []),
  )
  const mentionOrigin = originOf(settings?.mentionModel, mentionVariable, !isMentionSwitched)

  return {
    provider: {
      value: review.provider,
      ...originOf(settings?.provider, firstSet('REVIEW_PROVIDER')),
    },
    model: {
      value: review.model,
      ...originOf(settings?.model, firstSet('REVIEW_MODEL'), !isSwitched),
    },
    verifyModel: {
      value: review.verifyModel ?? null,
      ...originOf(settings?.verifyModel, firstSet('REVIEW_VERIFY_MODEL'), !isSwitched),
    },
    mentionProvider: {
      value: mention.provider,
      ...originOf(settings?.mentionProvider, firstSet('MENTION_PROVIDER')),
    },
    mentionModel: {
      value: mention.model,
      ...mentionOrigin,
      ...(mentionOrigin.source !== 'console' && isMentionOnReview && { source: 'reviewer' }),
    },
    effort: {
      value: review.effort,
      ...originOf(settings?.effort, firstSet('REVIEW_AGENT_EFFORT')),
    },
    maxTurns: {
      value: review.maxTurns,
      ...originOf(settings?.maxTurns, firstSet('REVIEW_AGENT_MAX_TURNS')),
    },
    maxBudgetUsd: {
      value: review.maxBudgetUsd ?? null,
      ...originOf(settings?.maxBudgetUsd, firstSet('REVIEW_AGENT_MAX_BUDGET_USD')),
    },
  }
}

export async function reviewerOrigins(): Promise<ReviewerOrigins> {
  return reviewerOriginsFrom(whiskersEnvConfig, await studioReviewer())
}
