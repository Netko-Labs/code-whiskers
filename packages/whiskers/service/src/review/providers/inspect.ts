import {
  type MentionStatus,
  REVIEW_CREDENTIAL_NAMES,
  REVIEW_PROVIDER_CREDENTIALS,
  type ReviewerCheck,
  type ReviewerReport,
  type ReviewerTestResult,
} from '@code-whiskers/whiskers-domain'
import { generateText } from 'ai'
import { createTokenTally } from '../../shared/llm'
import { MENTION_PROBE, MENTION_PROBE_TIMEOUT_MS } from './constants'
import { credentialPresence } from './credentials'
import { classifyApiError } from './errors'
import { reviewProvider } from './factory'
import { languageModelOf } from './models'
import { resolveReviewer } from './settings'
import type { MentionAnswerer, ResolvedReviewer, ReviewProvider } from './types'

function mentionStatus({ config, credentials }: ResolvedReviewer): MentionStatus {
  const { provider, model } = config.mention
  const names = REVIEW_PROVIDER_CREDENTIALS[provider]
  const held = credentialPresence(names, credentials)
  const missing = `add ${names.join(' or ')} in the AI reviewer settings — mentions and fixes fail without it`
  return {
    provider,
    model,
    credentials: held,
    problems: held.some((key) => key.isSet) ? [] : [missing],
  }
}

export async function reportOf(
  provider: ReviewProvider,
  resolved: ResolvedReviewer,
): Promise<ReviewerReport> {
  const status = await provider.status()
  const mention = mentionStatus(resolved)
  // The reviewer's own missing key is already in its problems, and mends both.
  const isOwnKey = mention.provider === provider.id
  return {
    ...status,
    problems: [...status.problems, ...(isOwnKey ? [] : mention.problems)],
    checker: provider.checker && { model: provider.checker.model },
    mention,
    keys: credentialPresence(REVIEW_CREDENTIAL_NAMES, resolved.credentials),
  }
}

/** What this worker runs right now, read fresh from studio's settings: presence, never values. */
export async function reviewerReport(): Promise<ReviewerReport> {
  return reportOf(await reviewProvider(true), await resolveReviewer())
}

export function mentionAnswerer(resolved: ResolvedReviewer): MentionAnswerer {
  const { config, credentials } = resolved
  const { provider, model, problems } = mentionStatus(resolved)
  const asked = { credentials: REVIEW_PROVIDER_CREDENTIALS[provider], model }
  return {
    provider,
    model,
    probe: async () => {
      if (problems[0]) throw new Error(problems[0])
      return generateText({
        model: languageModelOf(provider, model, config, credentials),
        prompt: MENTION_PROBE,
        abortSignal: AbortSignal.timeout(MENTION_PROBE_TIMEOUT_MS),
      }).catch((error: unknown) => {
        throw classifyApiError(error, asked)
      })
    },
  }
}

async function check(
  asked: Pick<ReviewerCheck, 'role' | 'provider' | 'model'>,
  probe: () => Promise<unknown>,
): Promise<ReviewerCheck> {
  const started = performance.now()
  const error = await probe().then(
    () => null,
    (reason: unknown) => (reason instanceof Error ? reason.message : String(reason)),
  )
  const latencyMs = Math.round(performance.now() - started)
  return { ...asked, isOk: error === null, latencyMs, error }
}

/** Every failure in one line, the reviewer's as it came; a shared one is said once. */
function failureOf(checks: ReviewerCheck[]): string | null {
  const [reviewer] = checks
  const said = checks
    .filter((one) => one.error && (one === reviewer || one.error !== reviewer?.error))
    .map((one) => (one === reviewer ? one.error : `${one.role} (${one.model}): ${one.error}`))
  return said.length > 0 ? said.join(' · ') : null
}

/**
 * One tiny answer from every model in use. A role on the reviewer's own provider and model shares
 * its result instead of paying for a second one; only the Agent SDK can fail where a plain call to
 * the same model would not, so then mentions are asked after all.
 */
export async function testModels(
  provider: ReviewProvider,
  mentions: MentionAnswerer,
): Promise<ReviewerTestResult> {
  const tokens = createTokenTally()
  const { id, model, checker } = provider
  const reviewing = check({ role: 'reviewer', provider: id, model }, () => provider.probe(tokens))
  const checking = async () => {
    if (!checker) return []
    if (checker.model === model) return [{ ...(await reviewing), role: 'checker' as const }]
    const asked = { role: 'checker', provider: id, model: checker.model } as const
    return [await check(asked, () => checker.probe(tokens))]
  }
  const answering = async () => {
    if (mentions.provider === id && mentions.model === model) {
      const reviewer = await reviewing
      if (reviewer.isOk || !provider.isAgentic) return { ...reviewer, role: 'mentions' as const }
    }
    const asked = { role: 'mentions', provider: mentions.provider, model: mentions.model } as const
    return check(asked, mentions.probe)
  }
  const [reviewer, checked, answered] = await Promise.all([reviewing, checking(), answering()])
  const checks = [reviewer, ...checked, answered]
  return {
    provider: id,
    model,
    isOk: checks.every((one) => one.isOk),
    latencyMs: Math.max(...checks.map((one) => one.latencyMs)),
    error: failureOf(checks),
    checks,
  }
}

/** Proves that the keys and models of the reviewer, its checker and mentions answer, no more. */
export async function testReviewer(): Promise<ReviewerTestResult> {
  return testModels(await reviewProvider(true), mentionAnswerer(await resolveReviewer()))
}
