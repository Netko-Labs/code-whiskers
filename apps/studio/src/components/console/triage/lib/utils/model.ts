import {
  type CountSource,
  countSources,
  cutNote,
  LIST_OF_HELD,
  unansweredOf,
} from '../../../shared/console-data'
import type { TriageFilter } from '../../../shared/console-model'
import type {
  ListedTriage,
  SettledTriage,
  TriageCounts,
  TriageEntries,
  TriageRequest,
} from '../types'
import { FILTER_SOURCE } from '../values'
import { matchesFilter, matchesWords, tabsOf } from './entries'
import { goneNote } from './words'

const hasAll = (sources: TriageEntries['sources'], reads: CountSource[]): boolean => {
  const { missing, waiting } = unansweredOf(sources, reads)
  return missing.length + waiting.length === 0
}

/** The page, from what the bucket holds and what the address asks of it. */
export function triageModelOf(
  all: TriageEntries,
  { bucket, search, words }: TriageRequest,
): ListedTriage {
  const { scope, entries, beyond, sources, goneCount } = all
  const isDone = search.done === 1 && bucket !== 'snoozed'
  const tabs = tabsOf(bucket, isDone).map(({ filter }) => filter)
  const filter = tabs.find((candidate) => candidate === search.filter)
  const isScoped = scope.value !== null
  const readsOf = (kind: TriageFilter | undefined) => {
    const reads = countSources({ bucket, isScoped, lists: kind && [FILTER_SOURCE[kind]] })
    // What was decided is asked for by itself, and has items nobody owns.
    return isDone ? reads.map((name) => LIST_OF_HELD[name] ?? name) : reads
  }

  // The other buckets ask for their issues by id: only the inbox can hold more than it read.
  const hasBeyond = (kind: TriageFilter | undefined) =>
    bucket === 'inbox' && !isDone && (kind === undefined || kind === 'errors')
  const unread = (kind: TriageFilter | undefined) => (hasBeyond(kind) ? beyond.count : 0)
  const isWhole = (kind: TriageFilter | undefined) =>
    unread(kind) !== null && cutNote(sources, readsOf(kind)) === null

  const ofTab = entries.filter((entry) => matchesFilter(entry, filter))
  const shown = words ? ofTab.filter((entry) => matchesWords(entry, words)) : ofTab
  const reads = readsOf(filter)
  const kinds: TriageCounts['kinds'] = {}
  for (const kind of tabs) {
    if (kind === 'alerts' && !all.canCountAlerts) continue
    const count = entries.filter((entry) => matchesFilter(entry, kind)).length + (unread(kind) ?? 0)
    // None among those read says nothing about the rest.
    const isTold = count > 0 || isWhole(kind)
    if (isTold && hasAll(sources, readsOf(kind))) kinds[kind] = { count, isFloor: !isWhole(kind) }
  }
  // The words are looked for in what was read, so what lies beyond may match too.
  const rest = words ? 0 : (unread(filter) ?? 0)
  const canCount = filter !== 'alerts' || all.canCountAlerts
  const total = canCount && hasAll(sources, reads) ? shown.length + rest : null
  const isFloor = !isWhole(filter) || (!!words && unread(filter) !== 0)

  return {
    bucket,
    scope,
    filter,
    isDone,
    words,
    view: [bucket, filter, isDone, scope.organization, scope.value].join('|'),
    entries: shown,
    counts: { kinds, total, isFloor },
    gaps: unansweredOf(sources, reads),
    beyond: hasBeyond(filter) ? beyond : { ...beyond, count: 0, hasMore: false },
    notes: [cutNote(sources, reads), filter ? null : goneNote(goneCount)].filter(
      (note) => note !== null,
    ),
    isEmpty: total === 0 && !isFloor && !filter && !words && !scope.isGone,
  }
}

/** An empty list is not settled before it is known whether anything ever arrived at all. */
export function settledOf(
  { isEmpty, gaps }: Pick<ListedTriage, 'isEmpty' | 'gaps'>,
  isFresh: boolean | undefined,
): SettledTriage {
  const isAsking = isEmpty && isFresh === undefined
  return {
    isSettled: gaps.waiting.length === 0 && !isAsking,
    isEmpty: isEmpty && !isAsking,
    isFresh: isEmpty && isFresh === true,
  }
}
