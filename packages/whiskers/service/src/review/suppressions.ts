import { createLogger } from '@code-whiskers/logger'
import { readFromStudio } from './studio-client'
import type { SuppressionList } from './types'

const logger = createLogger('whiskers-suppressions')

export interface Suppression {
  itemKind: string
  itemRef: string
  status: string
  note: string | null
}

/**
 * Findings humans have already dismissed, resolved or snoozed on this repo; null when studio did
 * not answer, which is not the same as none.
 */
export async function readSuppressions(scope: string): Promise<SuppressionList | null> {
  const { value, headers, isKnown } = await readFromStudio<Suppression[]>(
    'suppressions',
    { scope },
    [],
  )
  if (!isKnown) return null
  const isWhole = headers.get('x-suppressions-truncated') !== 'true'
  if (!isWhole) {
    logger.warn({ scope, kept: value.length }, 'suppressions truncated; oldest decisions dropped')
  }
  return { suppressions: value.filter(({ itemKind }) => itemKind === 'finding'), isWhole }
}

export async function fetchSuppressions(scope: string): Promise<Suppression[]> {
  return (await readSuppressions(scope))?.suppressions ?? []
}
