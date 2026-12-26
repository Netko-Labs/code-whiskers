import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { endSnoozes, reportMissedTransitions } from '../mutations'
import { repeat } from '../shared/repeat'
import { postToStudio } from '../shared/studio'
import { ALERT_FIRST_RUN_MS, ALERT_INTERVAL_MS, ALERT_LOOKBACK_MS } from './constants'
import { evaluateRule } from './evaluate'
import { fireRule, readRules } from './report'
import type { AlertRule } from './types'

const logger = createLogger('whiskers-alerts')

/** The rule's next cursor, or null when studio missed a firing and the pass must be re-read. */
async function runRule(rule: AlertRule, now: Date): Promise<Date | null> {
  const { firings, isActive, cursor } = await evaluateRule(rule, now)
  const isComplete = await fireRule(rule, firings)
  if (!isActive && rule.state === 'firing') await postToStudio(`alert-rules/${rule.id}/quiet`, {})
  return isComplete ? cursor : null
}

/**
 * Studio throttles and records each firing; this pass only reports what holds, then moves each
 * rule's cursor so event triggers resume where they stopped. Last, it says which issues came back
 * when studio has not heard of it, those among them whose snooze was over when it began.
 */
export async function runAlertPass(now = new Date()): Promise<void> {
  await endSnoozes(now)
  const cursors = new Map<string, string[]>()
  for (const rule of await readRules()) {
    try {
      const cursor = await runRule(rule, now)
      if (!cursor) continue
      const at = cursor.toISOString()
      cursors.set(at, [...(cursors.get(at) ?? []), rule.id])
    } catch (error) {
      logger.warn({ rule: rule.name, err: error }, 'alert evaluation failed')
      reportError(error, { tags: { task: 'alerts' } })
    }
  }
  for (const [at, ids] of cursors) await postToStudio('alert-rules/evaluated', { ids, at })
  await reportMissedTransitions(new Date(now.getTime() - ALERT_LOOKBACK_MS))
}

/** One pass a minute. Without an internal token there is nothing to read. */
export function startAlertLoop(): void {
  if (!whiskersEnvConfig.app.internalToken) {
    logger.info('INTERNAL_TOKEN unset — alert rules are not evaluated')
    return
  }
  repeat('alerts', runAlertPass, { firstAfterMs: ALERT_FIRST_RUN_MS, everyMs: ALERT_INTERVAL_MS })
}
