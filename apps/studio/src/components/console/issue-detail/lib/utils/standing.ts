import type { IssuePeriod, WhiskersIssue } from '@/integrations/whiskers'
import { DAY_MS, formatAge } from '@/shared/format-date'
import { upperFirst } from '@/shared/letter-case'
import { stateNote } from '../../../shared/issue-lifecycle'
import { ACTIVE_WINDOW_MS } from '../constants'
import type { Standing } from '../types'

/** The answer under the title: is it still happening, or what was decided about it. */
export function standingOf(issue: WhiskersIssue, now: Date): Standing {
  const { eventCount, firstRelease, lastRelease, lastSeen } = issue
  const isOnce = eventCount === 1
  return {
    lead: upperFirst(stateNote(issue, now) ?? (isOnce ? 'happened once' : pulseOf(lastSeen, now))),
    isOnce,
    isOneRelease: !isOnce && firstRelease !== null && firstRelease === lastRelease,
  }
}

function pulseOf(lastSeen: Date, now: Date): string {
  const isActive = now.getTime() - lastSeen.getTime() < ACTIVE_WINDOW_MS
  return isActive ? 'still happening' : `quiet for ${formatAge(lastSeen, now)}`
}

/** A young issue fits in a day, hour by hour; an older one needs the fortnight to show its start. */
export function firstPeriodOf(issue: WhiskersIssue | undefined, now: Date): IssuePeriod {
  return issue && now.getTime() - issue.firstSeen.getTime() < DAY_MS ? '24h' : '14d'
}

/** What was done with it last, as in "it was resolved". */
export function lastChangeOf({
  status,
  archivedUntil,
}: Pick<WhiskersIssue, 'status' | 'archivedUntil'>): string {
  if (status === 'unresolved') return 'reopened'
  return status === 'archived' && archivedUntil ? 'snoozed' : status
}
