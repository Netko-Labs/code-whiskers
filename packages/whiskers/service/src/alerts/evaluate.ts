import { clip } from '../shared/words'
import { ALERT_TITLE_MAX } from './constants'
import { busyProjects, frequentIssues, newIssues } from './issues'
import { finishedReviews, settledPullRequests } from './reviews'
import type { AlertEvaluation, AlertFiring, AlertNews, AlertRule } from './types'
import { cursorFor } from './utils'

/**
 * Event triggers (new issue, reviews) read since the cursor and fire per subject; rate triggers
 * read their sliding window. Regressions are not here: studio alerts on them when it hears that the
 * issue came back. Studio throttles and dedupes; this only finds what holds.
 */
export async function evaluateRule(rule: AlertRule, now = new Date()): Promise<AlertEvaluation> {
  const range = { since: cursorFor(rule, now), until: now }
  const firings: AlertFiring[] = []
  let cursor = now
  let isActive = false
  const take = (news: AlertNews) => {
    firings.push(...news.firings)
    cursor = news.cursor
  }
  for (const trigger of rule.triggers) {
    switch (trigger) {
      case 'new_issue':
        take(await newIssues(rule, range))
        break
      case 'issue_frequency':
      case 'error_rate': {
        const found =
          trigger === 'issue_frequency'
            ? await frequentIssues(rule, now)
            : await busyProjects(rule, now)
        firings.push(...found)
        isActive = found.length > 0
        break
      }
      case 'review_failed':
      case 'blocking_review':
        take(await finishedReviews(rule, trigger, range))
        break
      case 'needs_human':
      case 'mergeable':
        take(await settledPullRequests(rule, trigger, range))
        break
    }
  }
  return {
    firings: firings.map((firing) => ({ ...firing, title: clip(firing.title, ALERT_TITLE_MAX) })),
    isActive,
    cursor,
  }
}
