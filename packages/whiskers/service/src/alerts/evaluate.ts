import { clip } from '../shared/words'
import { ALERT_OVERLAP_MS, ALERT_TITLE_MAX } from './constants'
import { busyProjects, frequentIssues, newIssues } from './issues'
import { returnedIssues } from './returns'
import { finishedReviews, settledPullRequests } from './reviews'
import type { AlertEvaluation, AlertFiring, AlertNews, AlertRule } from './types'
import { cursorFor, lastCallAt } from './utils'

/**
 * Event triggers (issues, reviews) read since the cursor and fire per subject; rate triggers read
 * their sliding window. Studio alerts by itself on the event that opened an issue again, so of the
 * regressions only those are here that reach a rule's place later. Studio throttles and dedupes;
 * this only finds what holds.
 */
export async function evaluateRule(rule: AlertRule, now = new Date()): Promise<AlertEvaluation> {
  const range = { since: cursorFor(rule, now), until: now }
  const firings: AlertFiring[] = []
  const events: AlertNews['firings'] = []
  const cutoffs: number[] = []
  let isActive = false
  const take = (news: AlertNews) => {
    events.push(...news.firings)
    if (news.through) cutoffs.push(news.through.getTime())
  }
  for (const trigger of rule.triggers) {
    switch (trigger) {
      case 'new_issue':
        take(await newIssues(rule, range))
        break
      case 'issue_regressed':
        take(await returnedIssues(rule, range))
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
  const through = Math.min(...cutoffs)
  // A backlog can outlast the look back, and what waits for its end would never be told.
  const dueUntil = Math.max(through, lastCallAt(now))
  for (const { at, firing } of events) {
    if (at.getTime() <= dueUntil) firings.push(firing)
  }
  return {
    firings: firings.map((firing) => ({ ...firing, title: clip(firing.title, ALERT_TITLE_MAX) })),
    isActive,
    // cursorFor subtracts the overlap. Only a pass that caught up needs to reread it.
    cursor: cutoffs.length ? new Date(through + ALERT_OVERLAP_MS) : now,
  }
}
