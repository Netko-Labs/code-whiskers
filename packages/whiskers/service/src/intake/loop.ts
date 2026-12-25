import { createLogger } from '@code-whiskers/logger'
import { ingestLimits, refreshLimits } from '../limits'
import { repeat } from '../shared/repeat'
import { forgetFullBudgets } from './budgets'
import { INTAKE_INTERVAL_MS } from './constants'
import { saveRefusals } from './refusals'
import { perProject } from './utils'

const logger = createLogger('whiskers-intake')

async function pass(): Promise<void> {
  await refreshLimits()
  forgetFullBudgets()
  for (const [projectId, turnedAway] of perProject(await saveRefusals())) {
    logger.warn({ projectId, turnedAway, perMinute: ingestLimits() }, 'requests over the limit')
  }
}

/** Asks for the limits, and says what was turned away: one line a project, however much it was. */
export function startIntakeLoop(): void {
  repeat('intake', pass, { firstAfterMs: 0, everyMs: INTAKE_INTERVAL_MS })
}
