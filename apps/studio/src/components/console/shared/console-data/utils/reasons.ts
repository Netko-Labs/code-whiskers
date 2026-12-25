import { countOf, formatInteger } from '@/components/shared/stats'
import { type IssueBadge, loudestBadge } from '@/integrations/whiskers'
import { listedFacts, loopWords } from '../../../code-review/shared/review-model'
import type { ConsoleItem } from '../../console-model'
import { shortRelease } from '../../issue-lifecycle'
import type { LoopStanding } from '../../ring-state'
import { alertCondition } from './alerts'
import { loggedThisHour } from './items'

/** What a band of the Pull requests page says for all of its rows, a single one says itself. */
const STANDING_WORDS: Partial<Record<LoopStanding, string>> = {
  merged: 'merged',
  closed: 'closed',
  unread: 'not reviewed',
  mergeable: 'ready to merge',
}

const times = (count: number) => (count === 1 ? 'once' : `${formatInteger(count)} times`)

const inRelease = (words: string, release: string | null | undefined) =>
  release ? `${words} in ${shortRelease(release)}` : words

function issueReason({ issue, echoes = [] }: ConsoleItem): string {
  if (!issue) return ''
  const words: Record<IssueBadge, string> = {
    regressed: inRelease('came back', issue.regressedRelease),
    returned: 'back from the archive',
    spiking: issue.lastHourEvents ? `${times(issue.lastHourEvents)} this hour` : 'spiking',
    new: inRelease('new', issue.firstRelease),
  }
  const badge = loudestBadge(issue)
  const logged = echoes.reduce((total, { count }) => total + count, 0)
  return [
    badge && words[badge],
    countOf(issue.eventCount, 'event'),
    logged > 0 && countOf(logged, 'log line'),
  ]
    .filter(Boolean)
    .join(' · ')
}

function reviewReason({ pull }: ConsoleItem): string {
  if (!pull) return ''
  const facts = listedFacts(pull)
  const words = loopWords(facts, pull.pushes)
  return STANDING_WORDS[facts.standing] ?? `${words.charAt(0).toLowerCase()}${words.slice(1)}`
}

function logReason({ log }: ConsoleItem): string {
  if (!log) return ''
  const now = loggedThisHour(log)
  return now > 0
    ? `${countOf(now, 'log line')} this hour`
    : `${countOf(log.count, 'log line')} today, none this hour`
}

/** Why it is here, in a few words that a sentence can go on with. */
export function reasonOf(item: ConsoleItem): string {
  if (item.issue) return issueReason(item)
  if (item.kind === 'review') return reviewReason(item)
  if (item.kind === 'log') return logReason(item)
  return item.alert ? `alert firing · ${alertCondition(item.alert)}` : 'alert firing'
}

/** The smallest place that finds it again: a pull request, the service that logged it, a project. */
export function placeOf(item: ConsoleItem): string {
  if (item.kind === 'review') return `${item.scopeLabel}${item.handle}`
  return item.log?.service ?? item.scopeLabel
}

/** The second line of a row: "Came back in 4.12.1 · 19 events · checkout-api". */
export function reasonAndPlace(item: ConsoleItem): string {
  const reason = reasonOf(item)
  return `${reason.charAt(0).toUpperCase()}${reason.slice(1)} · ${placeOf(item)}`
}
