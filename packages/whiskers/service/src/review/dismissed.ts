import type { Finding } from '@code-whiskers/whiskers-domain'
import { standingOf, suppressedFindings } from './settle'
import { fetchSuppressions } from './suppressions'

/**
 * Which of a pull request's findings the console has dismissed. Their rows stay on the review, to
 * be brought back from there; whoever says what is open leaves them out.
 */
export async function dismissedAmong(
  scope: string,
  findings: Finding[],
): Promise<(row: Finding) => boolean> {
  const suppressed = suppressedFindings(await fetchSuppressions(scope))
  if (suppressed.length === 0) return () => false
  return standingOf({ threads: null, rows: [], history: findings, suppressed }).isDismissed
}
