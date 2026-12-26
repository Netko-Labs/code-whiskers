import type { LoopHistory } from '../../queries'
import type { PriorThread, Suppressed, Suppression } from '../types'
import { commentIdOf, isRowOf, threadOfRow } from './rows'
import { isAnswered } from './settle'
import { isSameFinding } from './similar'
import type {
  Fate,
  FindingName,
  NamedDismissal,
  NamedFinding,
  Standing,
  StandingInput,
  Whereabouts,
} from './types'

/** Console dismissals are keyed `file:title` — the file never holds a colon, the title may. */
export function suppressedFindings(suppressions: Suppression[]): Suppressed[] {
  return suppressions
    .filter((s) => s.itemKind === 'finding')
    .map((s) => {
      const at = s.itemRef.indexOf(':')
      return { file: s.itemRef.slice(0, at), title: s.itemRef.slice(at + 1), note: s.note }
    })
    .filter((s) => s.file && s.title)
}

/** One finding goes by several titles: each round words it anew, its id stays. */
function nameOf(finding: FindingName | PriorThread): NamedFinding {
  const file = 'path' in finding ? finding.path : finding.file
  const { fingerprint, title } = finding
  return { key: fingerprint ?? `${file}:${title}`, file, title }
}

/**
 * The findings the console's dismissals are about. One that names a finding here, under any title
 * it has had, is about that one alone; else it covers whatever is worded much like it.
 */
function dismissalsByKey(
  named: NamedFinding[],
  suppressed: Suppressed[],
): ReadonlyMap<string, NamedDismissal[]> {
  return Map.groupBy(
    suppressed.flatMap(({ file, title, note }) => {
      const exact = named.filter((name) => name.file === file && name.title === title)
      const about =
        exact.length > 0
          ? exact
          : named.filter(
              (name) =>
                name.file === file &&
                isSameFinding({ ...name, line: null }, { file, line: null, title }),
            )
      return about.map(({ key }) => ({ key, itemRef: `${file}:${title}`, note }))
    }),
    ({ key }) => key,
  )
}

/**
 * What the console keeps the dismissals of a finding under, none when it dismissed none. `known`
 * has every title a finding has had.
 */
export function dismissalsOf(
  suppressed: Suppressed[],
  known: (FindingName | PriorThread)[],
): (finding: FindingName | PriorThread) => string[] {
  const dismissals = dismissalsByKey(known.map(nameOf), suppressed)
  return (finding) => [
    ...new Set(dismissals.get(nameOf(finding).key)?.map(({ itemRef }) => itemRef)),
  ]
}

/** Which findings the console dismissed. */
export function matchDismissals(
  suppressed: Suppressed[],
  known: (FindingName | PriorThread)[],
): (finding: FindingName | PriorThread) => boolean {
  const refsOf = dismissalsOf(suppressed, known)
  return (finding) => refsOf(finding).length > 0
}

/** GitHub counts its comments up: the later conversation has the higher number. */
const numberOf = (url: string | null | undefined): number => Number(commentIdOf(url))

/** What was said with the newest dismissal of a finding, `null` for nothing; else `undefined`. */
export function dismissalNotes(
  suppressed: Suppressed[],
  known: (FindingName | PriorThread)[],
): (finding: FindingName | PriorThread) => string | null | undefined {
  const dismissals = dismissalsByKey(known.map(nameOf), suppressed)
  return (finding) => dismissals.get(nameOf(finding).key)?.[0]?.note
}

/**
 * What became of a thread's finding, if a round let go of it: on the conversation it was on then and
 * on older ones, but for the one it is open on again. A later one is there because it was raised
 * anew. The id is that of the last row: two that are open at once have one each, while both comments
 * carry the first.
 */
function whereaboutsIn({ reviews, findings }: LoopHistory): (thread: PriorThread) => Whereabouts {
  const fates = new Map<string, Fate>()
  const ids = new Map<number, string>()
  const places = new Map<string, number>()
  const letGo = (outcome: Fate['outcome'], gone: string[]) => {
    for (const one of gone) {
      const place = places.get(one) || Number.POSITIVE_INFINITY
      fates.set(one, { outcome, upTo: Math.max(place, fates.get(one)?.upTo ?? 0) })
    }
  }
  for (const { id, fixedSinceLastRound, withdrawnSinceLastRound } of reviews) {
    for (const { reviewId, fingerprint, threadUrl } of findings) {
      if (reviewId !== id || !fingerprint) continue
      const place = numberOf(threadUrl)
      const fate = fates.get(fingerprint)
      if (place) ids.set(place, fingerprint)
      places.set(fingerprint, place)
      if (fate && place) fates.set(fingerprint, { ...fate, openOn: place })
      else fates.delete(fingerprint)
    }
    letGo('fixed', fixedSinceLastRound)
    letGo('withdrawn', withdrawnSinceLastRound)
  }
  return ({ url, fingerprint }) => {
    const place = numberOf(url)
    const id = ids.get(place) ?? fingerprint ?? ''
    const fate = fates.get(id)
    const isOpenAgain = fate && (place === fate.openOn || place > fate.upTo)
    return { fate: isOpenAgain ? undefined : fate, isLeft: place < (places.get(id) ?? 0) }
  }
}

/**
 * A thread whose finding was let go of reads as closed, also where GitHub refused to close it. Only
 * a person who opens a closed one again, or answers it, has a later word. Taking a dismissal back
 * in the console is none on what was fixed, nor on a thread the finding has left for a later one.
 */
function withFate(thread: PriorThread, { fate, isLeft }: Whereabouts): PriorThread {
  const isFixed = fate?.outcome === 'fixed'
  const isAsBefore = thread.isBroughtBack && (isFixed || isLeft)
  const own = isAsBefore ? { ...thread, isReopened: false } : thread
  if (!fate || own.isReopened || isAnswered(own)) return own
  return isFixed ? { ...own, isFixed } : { ...own, isResolved: true }
}

/**
 * What still stands once GitHub's and the console's decisions count. `history` knows every title a
 * finding has had. When GitHub listed no threads, the last review's `rows` stand in, unanswered.
 */
export function standingOf(input: StandingInput): Standing {
  const { rows, history, suppressed } = input
  const whereaboutsOf = whereaboutsIn(history)
  const shown =
    input.threads?.map((thread) => withFate(thread, whereaboutsOf(thread))) ?? rows.map(threadOfRow)
  const isDismissed = matchDismissals(suppressed, [...history.findings, ...shown])
  const threads = shown.map((thread) =>
    isDismissed(thread) ? { ...thread, isDismissed: true } : thread,
  )
  return {
    threads,
    isDismissed,
    isOpen: (row) => {
      if (isDismissed(row)) return false
      const own = threads.filter((thread) => isRowOf(row, thread))
      const thread = own.find(({ isFixed }) => !isFixed)
      if (thread) return !isAnswered(thread)
      // A row that names a thread GitHub no longer lists: somebody deleted the comment.
      return own.length > 0 || !row.threadUrl || !input.threads
    },
  }
}
