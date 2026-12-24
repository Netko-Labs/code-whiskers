import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { DECISION_RETRY_DELAYS_MS, DECISION_TIMEOUT_MS } from './constants'
import type { FindingDecision } from './types'

const logger = createLogger('studio-whiskers')

/** Why whiskers does not know of it yet, or `null` once it does. */
async function tell(decision: FindingDecision): Promise<string | null> {
  const { url, internalToken } = studioEnvConfig.whiskers
  try {
    const response = await fetch(new URL('/internal/reviews/recompute', url), {
      method: 'POST',
      headers: { authorization: `Bearer ${internalToken}`, 'content-type': 'application/json' },
      body: JSON.stringify(decision),
      signal: AbortSignal.timeout(DECISION_TIMEOUT_MS),
    })
    return response.ok ? null : `HTTP ${response.status}`
  } catch (error) {
    return String(error)
  }
}

/** Holds no process, as `Bun.sleep` does: a studio told to stop would wait for the next attempt. */
const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms).unref()
  })

async function keepTelling(decision: FindingDecision): Promise<void> {
  let refusal = await tell(decision)
  for (const delay of DECISION_RETRY_DELAYS_MS) {
    if (!refusal) return
    await pause(delay)
    refusal = await tell(decision)
  }
  if (refusal) {
    logger.warn({ repo: decision.repo, err: refusal }, 'whiskers did not hear of a decision')
  }
}

/**
 * Has whiskers correct the checks of the finding's pull requests without a push. Nobody waits for
 * it: the decision is stored, and counts at the next review even if whiskers never answers.
 */
export function announceFindingDecision(repo: string, itemRef: string): void {
  const cut = itemRef.indexOf(':')
  const file = itemRef.slice(0, Math.max(cut, 0))
  const title = itemRef.slice(cut + 1)
  if (!studioEnvConfig.whiskers.internalToken || !file || !title) return
  void keepTelling({ repo, file, title })
}
