import { formatAgo } from '@/shared/format-date'
import {
  type CountSource,
  cutNote,
  isWorkerSilent,
  listSentence,
  missingNote,
  SOURCE_NAMES,
  type SourceQuery,
  type SourceState,
  sourceStateOf,
  unansweredOf,
  WORKER_SOURCES,
} from '../../../shared/console-data'
import type { ConsoleScope } from '../../../shared/console-scope'
import { OUTAGE_WORDS, type Outage } from '../../../shared/outage'
import type { GapNote, OverviewModel, SignalGaps } from '../types'
import { OUTAGE_ADVICE } from '../values'

const hasAnswered = (source: SourceState | undefined) =>
  source?.status === 'ready' || source?.status === 'stale'

/** What the headline can't see: a list that failed or is still loading may hold more. */
export function gapsOf(
  sources: Partial<Record<CountSource, SourceState>>,
  names = Object.keys(sources) as CountSource[],
  outage: Outage | null = null,
): SignalGaps {
  const stale = names.flatMap((name) => sources[name] ?? []).filter((it) => it.status === 'stale')
  return {
    ...unansweredOf(sources, names),
    // Studio still answering tells no access from an ended session, which both refuse.
    isRefused:
      hasAnswered(sources.alerts) &&
      WORKER_SOURCES.every((name) => sources[name]?.status === 'refused'),
    cut: cutNote(sources, names),
    staleSince: stale.length
      ? new Date(Math.min(...stale.map(({ answeredAt }) => answeredAt)))
      : null,
    outage,
  }
}

/**
 * The project list says which projects a repository has and which repository a project has. Asked
 * before it answers, the worker would count for neither and send zeros.
 */
export function canCountScope({ value }: ConsoleScope, projects: SourceQuery): boolean {
  return value === null || hasAnswered(sourceStateOf(projects))
}

/** Everything answered, and nothing waits or went on lately. */
export function isBlank({ signals, feed }: Pick<OverviewModel, 'signals' | 'feed'>): boolean {
  if (signals.isLoading || feed.isLoading) return false
  if (signals.gaps.missing.length + feed.missing.length > 0) return false
  return signals.count === 0 && feed.entries.length === 0
}

export function isWorkerDown({ missing }: SignalGaps): boolean {
  return isWorkerSilent(missing)
}

/** What the headline calls a silent worker; before anybody asked, silence is all that is known. */
export function silenceOf({ outage }: SignalGaps): string {
  return `${OUTAGE_WORDS[outage ?? 'unreachable'].who}.`
}

/** The line under the headline when it can't speak for everything; `count` is what it did count. */
export function noteOf(gaps: SignalGaps, now: Date, count = 0): GapNote | null {
  if (gaps.isRefused) return null
  if (isWorkerDown(gaps)) {
    const outage = gaps.outage ?? 'unreachable'
    // At zero the headline itself says who is silent.
    const words = [count > 0 && silenceOf(gaps), OUTAGE_WORDS[outage].next, OUTAGE_ADVICE[outage]]
    return { text: words.filter(Boolean).join(' '), isPending: false }
  }
  if (gaps.missing.length > 0) return { text: missingNote(gaps.missing), isPending: false }
  if (gaps.waiting.length > 0) {
    const names = gaps.waiting.map((name) => SOURCE_NAMES[name])
    return { text: `${listSentence(names, 'are still loading')}.`, isPending: true }
  }
  if (!gaps.staleSince) return null
  return {
    text: `This is from ${formatAgo(gaps.staleSince, now)}; the last refresh failed.`,
    isPending: false,
  }
}
