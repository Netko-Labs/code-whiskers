import { ResponseError } from '@/integrations/observability'
import { readInstanceHealth } from '@/integrations/studio-api'
import type { Outage } from '../types'

/** Nothing came back, or only that something broke. A refusal is an answer. */
export const isNoAnswer = (error: unknown): boolean =>
  error instanceof ResponseError ? error.status >= 500 : error instanceof TypeError

/** Studio asks the worker and says what it heard, so silence here is studio's own. */
export async function askStudio(): Promise<Outage | null> {
  try {
    const { status } = await readInstanceHealth()
    return status === 'ok' ? null : status
  } catch (error) {
    return isNoAnswer(error) ? 'away' : null
  }
}
