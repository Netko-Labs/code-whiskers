import { createLogger } from '@code-whiskers/logger'
import { MAX_SUPPRESSION_PAGES } from './constants'
import { readFromStudio } from './studio-client'
import type { StudioAnswer, SuppressionList } from './types'

const logger = createLogger('whiskers-suppressions')

export interface Suppression {
  itemKind: string
  itemRef: string
  status: string
  note: string | null
}

/**
 * Findings humans have already dismissed, resolved or snoozed on this repo, newest first; null when
 * studio did not answer, which is not the same as none.
 */
export async function readSuppressions(scope: string): Promise<SuppressionList | null> {
  const suppressions: Suppression[] = []
  let after: string | null = null
  for (let page = 0; page < MAX_SUPPRESSION_PAGES; page += 1) {
    const answer: StudioAnswer<Suppression[]> = await readFromStudio(
      'suppressions',
      after ? { scope, after } : { scope },
      [],
    )
    if (!answer.isKnown) return null
    suppressions.push(...answer.value.filter(({ itemKind }) => itemKind === 'finding'))
    after = answer.headers.get('x-suppressions-next')
    if (after) continue
    // An older studio says that there is more, and has no way to ask for it.
    if (answer.headers.get('x-suppressions-truncated') !== 'true') {
      return { suppressions, isWhole: true }
    }
    break
  }
  logger.warn({ scope, kept: suppressions.length }, 'oldest dismissals not read')
  return { suppressions, isWhole: false }
}

export async function fetchSuppressions(scope: string): Promise<Suppression[]> {
  return (await readSuppressions(scope))?.suppressions ?? []
}
