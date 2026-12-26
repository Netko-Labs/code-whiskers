import { isReviewable, pathOf, readSection, sectionsOf } from '../chunk'
import { fetchDeltaDiff, narrowDelta } from '../delta'
import { rowsOf } from '../loop'
import { MAX_BASES, MAX_CHANGE_CHARS } from './constants'
import type { ChangeSince, OpenBlocker, RecheckInput } from './types'

/** The commits these blockers were raised on, the oldest first. */
function raisedOn(blockers: OpenBlocker[], { history }: RecheckInput): string[] {
  const ids = new Set(
    blockers.flatMap(({ thread, row }) => thread.fingerprint ?? row?.fingerprint ?? []),
  )
  const unseen = new Set(ids)
  return history.reviews
    .filter((review) => {
      const first = rowsOf(history, review.id).filter((row) => unseen.has(row.fingerprint ?? ''))
      for (const { fingerprint } of first) unseen.delete(fingerprint ?? '')
      return first.length > 0
    })
    .map(({ headSha }) => headSha)
}

/** What a file's section holds beside the part of it that is shown already. */
function besides(section: string, shown = ''): string {
  const { header, hunks } = readSection(section)
  const known = new Set(readSection(shown).hunks)
  const left = hunks.filter((hunk) => !known.has(hunk))
  return shown && left.length === 0 ? '' : header + left.join('')
}

/**
 * The files in question first, then what is the author's own, then what else changed in any file: a
 * fix may have come with a merge too. What has no room is named.
 */
function fitted(
  raw: string,
  own: string,
  files: string[],
  unreviewed: string[],
): Omit<ChangeSince, 'since'> {
  const isAsked = (section: string) => files.includes(pathOf(section))
  const reviewed = (diff: string) =>
    sectionsOf(diff).filter((one) => isReviewable(pathOf(one), unreviewed))
  const other = (one: string) => !isAsked(one)
  const mine = new Map(
    reviewed(own)
      .filter(other)
      .map((section) => [pathOf(section), section]),
  )
  const all = reviewed(raw)
  const inOrder = [
    ...all.filter(isAsked),
    ...mine.values(),
    ...all.filter(other).map((section) => besides(section, mine.get(pathOf(section)))),
  ]
  const others = new Set<string>()
  let text = ''
  for (const section of inOrder) {
    const room = MAX_CHANGE_CHARS - text.length
    // A file in question is shown as far as it goes; half of another one says nothing.
    if (section.length <= room || (isAsked(section) && room > 0)) text += section.slice(0, room)
    else others.add(pathOf(section))
  }
  return { text: text.trimEnd(), others: [...others] }
}

/**
 * What changed since the oldest of these blockers was raised, wherever in the repository. After a
 * force-push its commit is no longer in the branch; then a later round's is tried, and at last it is
 * the pull request as a whole.
 */
export async function changeSince(
  blockers: OpenBlocker[],
  input: RecheckInput,
): Promise<ChangeSince> {
  const { ref, headSha, delta, diff, unreviewedPaths } = input
  const files = blockers.map(({ thread }) => thread.path)
  for (const since of raisedOn(blockers, input).slice(0, MAX_BASES)) {
    if (since === headSha) return { since, text: '', others: [] }
    if (since === delta?.from && delta.raw !== null) {
      return { since, ...fitted(delta.raw, delta.own, files, unreviewedPaths) }
    }
    const push = await fetchDeltaDiff(ref, since, headSha).catch(() => null)
    if (push) {
      const own = push.hasMerge ? narrowDelta(push.raw, diff) : push.raw
      return { since, ...fitted(push.raw, own, files, unreviewedPaths) }
    }
  }
  return { since: null, ...fitted(diff, diff, files, unreviewedPaths) }
}
