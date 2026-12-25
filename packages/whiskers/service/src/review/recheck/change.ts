import { isReviewable, pathOf, sectionsOf } from '../chunk'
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

/**
 * The files in question first, then what is the pull request's own, then what a merge brought in: a
 * fix may have come that way too. What has no room is named.
 */
function fitted(
  raw: string,
  own: string,
  files: string[],
  unreviewed: string[],
): Omit<ChangeSince, 'since'> {
  const isAsked = (section: string) => files.includes(pathOf(section))
  const isRelevant = (section: string) =>
    !isAsked(section) && isReviewable(pathOf(section), unreviewed)
  const mine = sectionsOf(own).filter(isRelevant)
  const named = new Set(mine.map(pathOf))
  const inOrder = [
    ...sectionsOf(raw).filter(isAsked),
    ...mine,
    ...sectionsOf(raw).filter((section) => isRelevant(section) && !named.has(pathOf(section))),
  ]
  const others: string[] = []
  let text = ''
  for (const section of inOrder) {
    const room = MAX_CHANGE_CHARS - text.length
    // A file in question is shown as far as it goes; half of another one says nothing.
    if (section.length <= room || (isAsked(section) && room > 0)) text += section.slice(0, room)
    else others.push(pathOf(section))
  }
  return { text: text.trimEnd(), others }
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
    const raw =
      since === delta?.from && delta.raw !== null
        ? delta.raw
        : await fetchDeltaDiff(ref, since, headSha).catch(() => null)
    if (raw !== null) {
      return { since, ...fitted(raw, narrowDelta(raw, diff), files, unreviewedPaths) }
    }
  }
  return { since: null, ...fitted(diff, diff, files, unreviewedPaths) }
}
