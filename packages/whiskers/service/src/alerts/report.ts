import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { dropStudioCache, postToStudio, readFromStudio } from '../review/studio-client'
import type { AlertFiring, AlertRule } from './types'

const logger = createLogger('whiskers-alerts')

/** Every rule that is not muted, as studio has it right now. */
export async function readRules(): Promise<AlertRule[]> {
  dropStudioCache('alert-rules')
  const { value } = await readFromStudio<AlertRule[]>('alert-rules', {}, [])
  return value.filter(({ triggers }) => Array.isArray(triggers))
}

/** False when studio missed one of them, so they have to be read again. */
export async function fireRule(rule: AlertRule, firings: AlertFiring[]): Promise<boolean> {
  let isComplete = true
  for (const { path, ...alert } of firings) {
    const url = new URL(path, whiskersEnvConfig.app.webBaseUrl).toString()
    isComplete =
      (await postToStudio(`alert-rules/${rule.id}/fire`, { ...alert, url })) && isComplete
  }
  if (firings.length > 0) logger.info({ rule: rule.name, count: firings.length }, 'alert fired')
  return isComplete
}
