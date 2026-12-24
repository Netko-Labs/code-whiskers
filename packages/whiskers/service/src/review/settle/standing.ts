import type { Finding } from '@code-whiskers/whiskers-domain'
import type { Suppression } from '../suppressions'
import type { PriorThread, Suppressed } from '../types'
import { isRowOf, threadOfRow } from './rows'
import { isAnswered } from './settle'
import { isSameFinding } from './similar'
import type { NamedFinding, Standing, StandingInput } from './types'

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
function nameOf(finding: Finding | PriorThread): NamedFinding {
  const file = 'path' in finding ? finding.path : finding.file
  const { fingerprint, title } = finding
  return { key: fingerprint ?? `${file}:${title}`, file, title }
}

/**
 * The findings the console's dismissals are about. One that names a finding here, under any title
 * it has had, is about that one alone; else it covers whatever is worded much like it.
 */
function dismissedKeys(named: NamedFinding[], suppressed: Suppressed[]): ReadonlySet<string> {
  return new Set(
    suppressed.flatMap(({ file, title }) => {
      const exact = named.filter((name) => name.file === file && name.title === title)
      const about =
        exact.length > 0
          ? exact
          : named.filter((name) =>
              isSameFinding({ ...name, line: null }, { file, line: null, title }),
            )
      return about.map(({ key }) => key)
    }),
  )
}

/**
 * What still stands once GitHub's and the console's decisions count. `history` knows every title a
 * finding has had. When GitHub listed no threads, the last review's `rows` stand in, unanswered.
 */
export function standingOf(input: StandingInput): Standing {
  const { rows, history, suppressed } = input
  const shown = input.threads ?? rows.map(threadOfRow)
  const dismissed = dismissedKeys([...history, ...shown].map(nameOf), suppressed)
  const threads = shown.map((thread) =>
    dismissed.has(nameOf(thread).key) ? { ...thread, isDismissed: true } : thread,
  )
  const isDismissed = (row: Finding) => dismissed.has(nameOf(row).key)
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
