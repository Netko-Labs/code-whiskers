import type { IssuePeriod, WhiskersIssue } from '@/integrations/whiskers'
import { formatAge } from '@/shared/format-date'
import { stateNote } from '../../../shared/issue-lifecycle'
import { ACTIVE_WINDOW_MS, DAY_MS } from '../constants'
import type { Standing } from '../types'

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** The answer under the title: is it still happening, or what was decided about it. */
export function standingOf(issue: WhiskersIssue, now: Date): Standing {
  const { eventCount, firstRelease, lastRelease, lastSeen } = issue
  const isOnce = eventCount === 1
  return {
    lead: sentence(stateNote(issue, now) ?? (isOnce ? 'happened once' : pulseOf(lastSeen, now))),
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
