import { formatAge } from '@/shared/format-date'
import {
  type CountSource,
  isCutShort,
  isWorkerSilent,
  listSentence,
  missingNote,
  SOURCE_NAMES,
  type SourceQuery,
  type SourceState,
  sourceStateOf,
  unansweredOf,
  WORKER_SILENT,
  WORKER_SOURCES,
} from '../../../shared/console-data'
import type { ConsoleScope } from '../../../shared/console-scope'
import type { GapNote, SignalGaps } from '../types'

const hasAnswered = (source: SourceState | undefined) =>
  source?.status === 'ready' || source?.status === 'stale'

/** What the headline can't see: a list that failed or is still loading may hold more. */
export function gapsOf(
  sources: Partial<Record<CountSource, SourceState>>,
  names = Object.keys(sources) as CountSource[],
): SignalGaps {
  const stale = names.flatMap((name) => sources[name] ?? []).filter((it) => it.status === 'stale')
  return {
    ...unansweredOf(sources, names),
    // Studio still answering tells no access from an ended session, which both refuse.
    isRefused:
      hasAnswered(sources.alerts) &&
      WORKER_SOURCES.every((name) => sources[name]?.status === 'refused'),
    isCut: isCutShort(sources, names),
    staleSince: stale.length
      ? new Date(Math.min(...stale.map(({ answeredAt }) => answeredAt)))
      : null,
  }
}

/**
 * The project list says which projects a repository has and which repository a project has. Asked
 * before it answers, the worker would count for neither and send zeros.
 */
export function canCountScope({ value }: ConsoleScope, projects: SourceQuery): boolean {
  return value === null || hasAnswered(sourceStateOf(projects))
}

export function isWorkerDown({ missing }: SignalGaps): boolean {
  return isWorkerSilent(missing)
}

/** The line under the headline when it can't speak for everything; `count` is what it did count. */
export function noteOf(gaps: SignalGaps, now: Date, count = 0): GapNote | null {
  if (gaps.isRefused) return null
  if (isWorkerDown(gaps)) {
    // At zero the headline itself says who is silent.
    const who = count > 0 ? `${WORKER_SILENT}. ` : ''
    return { text: `${who}Check WHISKERS_URL and the worker’s logs.`, isPending: false }
  }
  if (gaps.missing.length > 0) return { text: missingNote(gaps.missing), isPending: false }
  if (gaps.waiting.length > 0) {
    const names = gaps.waiting.map((name) => SOURCE_NAMES[name])
    return { text: `${listSentence(names, 'are still loading')}.`, isPending: true }
  }
  if (!gaps.staleSince) return null
  return {
    text: `This is from ${formatAge(gaps.staleSince, now)} ago; the last refresh failed.`,
    isPending: false,
  }
}
